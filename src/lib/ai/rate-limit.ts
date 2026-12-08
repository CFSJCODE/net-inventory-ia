/**
 * Limite de taxa das chamadas à IA (somente no servidor).
 *
 * Algoritmo: token bucket por chave. Cada balde tem `capacity` fichas e recebe
 * `capacity / windowMs` fichas por milissegundo; cada pedido gasta uma. Assim se
 * permite uma rajada curta (até `capacity`) e a taxa média fica limitada a
 * `capacity` pedidos por janela, sem o "efeito borda" de uma janela fixa.
 *
 * Três regras são checadas juntas e só gastam fichas se TODAS permitirem
 * (um pedido negado pelo limite global não consome a cota do usuário):
 *   - por usuário, por minuto: segura cliques repetidos e scripts;
 *   - por usuário, por hora: segura o uso contínuo que esgota a cota do provedor;
 *   - global, por minuto: teto da instalação, já que todos usam a mesma chave de API.
 *
 * Estado em memória: o NetInventory roda numa única instância Node (SQLite, um
 * processo por servidor), então não há outra réplica para sincronizar. Reiniciar
 * o serviço zera os baldes, o que é aceitável para um limite de proteção.
 *
 * Valores ajustáveis por variáveis de ambiente (0 desativa a regra):
 *   AI_RATE_LIMIT_USER_PER_MINUTE   (padrão 10)
 *   AI_RATE_LIMIT_USER_PER_HOUR     (padrão 120)
 *   AI_RATE_LIMIT_GLOBAL_PER_MINUTE (padrão 30)
 */

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MAX_BUCKETS = 10_000;

export interface RateRule {
  /** Nome curto usado na mensagem ao usuário. */
  name: string;
  scope: "user" | "global";
  capacity: number;
  windowMs: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export type RateDecision =
  | { allowed: true }
  | { allowed: false; rule: RateRule; retryAfterMs: number };

export class AiRateLimitError extends Error {
  readonly status = 429;
  readonly code = "AI_RATE_LIMITED";
  constructor(
    readonly rule: RateRule,
    readonly retryAfterSeconds: number,
  ) {
    super(rateLimitMessage(rule, retryAfterSeconds));
    this.name = "AiRateLimitError";
  }
}

function envLimit(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

export function defaultRules(): RateRule[] {
  const rules: RateRule[] = [
    { name: "por minuto", scope: "user", capacity: envLimit("AI_RATE_LIMIT_USER_PER_MINUTE", 10), windowMs: MINUTE_MS },
    { name: "por hora", scope: "user", capacity: envLimit("AI_RATE_LIMIT_USER_PER_HOUR", 120), windowMs: HOUR_MS },
    { name: "da instalação por minuto", scope: "global", capacity: envLimit("AI_RATE_LIMIT_GLOBAL_PER_MINUTE", 30), windowMs: MINUTE_MS },
  ];
  return rules.filter((r) => r.capacity > 0);
}

function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
}

export function rateLimitMessage(rule: RateRule, retryAfterSeconds: number): string {
  const who = rule.scope === "global" ? "Limite de uso da IA" : "Seu limite de uso da IA";
  const unit = rule.windowMs >= HOUR_MS ? "hora" : "minuto";
  return `${who} ${rule.name} foi atingido (${rule.capacity} pedidos por ${unit}). Tente novamente em ${formatWait(retryAfterSeconds)}.`;
}

export class TokenBucketLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly rules: RateRule[],
    private readonly now: () => number = Date.now,
  ) {}

  private bucketKey(rule: RateRule, userId: string, index: number) {
    return rule.scope === "global" ? `g:${index}` : `u:${index}:${userId}`;
  }

  /** Fichas disponíveis agora, sem gravar nada. */
  private peek(key: string, rule: RateRule, at: number): number {
    const bucket = this.buckets.get(key);
    if (!bucket) return rule.capacity;
    const refill = ((at - bucket.updatedAt) * rule.capacity) / rule.windowMs;
    return Math.min(rule.capacity, bucket.tokens + refill);
  }

  /** Checa todas as regras e, se todas permitirem, gasta uma ficha de cada. */
  consume(userId: string): RateDecision {
    const at = this.now();
    const checks = this.rules.map((rule, index) => {
      const key = this.bucketKey(rule, userId, index);
      return { rule, key, tokens: this.peek(key, rule, at) };
    });

    // A regra que exige a maior espera é a que vale para a mensagem.
    let denied: { rule: RateRule; retryAfterMs: number } | null = null;
    for (const c of checks) {
      if (c.tokens >= 1) continue;
      const retryAfterMs = Math.ceil(((1 - c.tokens) * c.rule.windowMs) / c.rule.capacity);
      if (!denied || retryAfterMs > denied.retryAfterMs) denied = { rule: c.rule, retryAfterMs };
    }
    if (denied) return { allowed: false, ...denied };

    for (const c of checks) this.buckets.set(c.key, { tokens: c.tokens - 1, updatedAt: at });
    this.sweep(at);
    return { allowed: true };
  }

  /** Remove baldes já cheios (equivalem a "nunca usado") para a memória não crescer sem limite. */
  private sweep(at: number) {
    if (this.buckets.size <= MAX_BUCKETS) return;
    for (const [key, bucket] of this.buckets) {
      const index = Number(key.split(":")[1]);
      const rule = this.rules[index];
      if (!rule || bucket.tokens + ((at - bucket.updatedAt) * rule.capacity) / rule.windowMs >= rule.capacity) {
        this.buckets.delete(key);
      }
    }
  }
}

// Sobrevive ao recarregamento de módulos do `next dev`, como o cliente do Prisma.
const globalForLimiter = globalThis as unknown as { aiRateLimiter?: TokenBucketLimiter };

function limiter(): TokenBucketLimiter {
  globalForLimiter.aiRateLimiter ??= new TokenBucketLimiter(defaultRules());
  return globalForLimiter.aiRateLimiter;
}

/**
 * Gasta uma ficha do usuário antes de um pedido à IA.
 * Lança AiRateLimitError (status 429, mensagem em português) quando o limite foi atingido.
 */
export function assertAiRateLimit(userId: string): void {
  const decision = limiter().consume(userId);
  if (!decision.allowed) {
    throw new AiRateLimitError(decision.rule, Math.max(1, Math.ceil(decision.retryAfterMs / 1000)));
  }
}

/** Apenas para testes. */
export function resetAiRateLimiter(): void {
  delete globalForLimiter.aiRateLimiter;
}
