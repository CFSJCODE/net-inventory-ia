import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AiRateLimitError,
  assertAiRateLimit,
  defaultRules,
  rateLimitMessage,
  resetAiRateLimiter,
  TokenBucketLimiter,
  type RateRule,
} from "./rate-limit";

const perMinute: RateRule = { name: "por minuto", scope: "user", capacity: 3, windowMs: 60_000 };
const globalRule: RateRule = { name: "da instalação por minuto", scope: "global", capacity: 4, windowMs: 60_000 };

function clock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

describe("TokenBucketLimiter", () => {
  it("permite a rajada até a capacidade e nega o pedido seguinte", () => {
    const c = clock();
    const limiter = new TokenBucketLimiter([perMinute], c.now);
    expect([1, 2, 3].map(() => limiter.consume("u1").allowed)).toEqual([true, true, true]);
    const denied = limiter.consume("u1");
    expect(denied).toMatchObject({ allowed: false, rule: perMinute, retryAfterMs: 20_000 });
  });

  it("repõe fichas na taxa da janela (3 por minuto = 1 a cada 20 s)", () => {
    const c = clock();
    const limiter = new TokenBucketLimiter([perMinute], c.now);
    for (let i = 0; i < 3; i++) limiter.consume("u1");
    c.advance(19_999);
    expect(limiter.consume("u1").allowed).toBe(false);
    c.advance(1);
    expect(limiter.consume("u1").allowed).toBe(true);
    expect(limiter.consume("u1").allowed).toBe(false);
  });

  it("isola os usuários entre si", () => {
    const limiter = new TokenBucketLimiter([perMinute], clock().now);
    for (let i = 0; i < 3; i++) limiter.consume("u1");
    expect(limiter.consume("u1").allowed).toBe(false);
    expect(limiter.consume("u2").allowed).toBe(true);
  });

  it("aplica o teto global a todos e não gasta a cota do usuário quando o global nega", () => {
    const c = clock();
    const limiter = new TokenBucketLimiter([perMinute, globalRule], c.now);
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("b").allowed).toBe(true);
    expect(limiter.consume("b").allowed).toBe(true);
    const denied = limiter.consume("c");
    expect(denied).toMatchObject({ allowed: false, rule: globalRule });
    // Passados 15 s o global repõe 1 ficha; "a" ainda tem 1 ficha própria, intocada pela negação.
    c.advance(15_000);
    expect(limiter.consume("a").allowed).toBe(true);
  });

  it("informa a regra com a maior espera quando várias negam", () => {
    const hourly: RateRule = { name: "por hora", scope: "user", capacity: 3, windowMs: 3_600_000 };
    const limiter = new TokenBucketLimiter([perMinute, hourly], clock().now);
    for (let i = 0; i < 3; i++) limiter.consume("u1");
    expect(limiter.consume("u1")).toMatchObject({ allowed: false, rule: hourly, retryAfterMs: 1_200_000 });
  });
});

describe("mensagem e configuração", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetAiRateLimiter();
  });

  it("gera mensagem clara em português", () => {
    expect(rateLimitMessage(perMinute, 20)).toBe(
      "Seu limite de uso da IA por minuto foi atingido (3 pedidos por minuto). Tente novamente em 20 s.",
    );
    expect(rateLimitMessage({ ...globalRule }, 90)).toContain("Limite de uso da IA da instalação por minuto");
    expect(rateLimitMessage({ ...perMinute, windowMs: 3_600_000, name: "por hora" }, 600)).toContain("por hora). Tente novamente em 10 minutos.");
  });

  it("lê os limites das variáveis de ambiente e desativa a regra com 0", () => {
    vi.stubEnv("AI_RATE_LIMIT_USER_PER_MINUTE", "5");
    vi.stubEnv("AI_RATE_LIMIT_USER_PER_HOUR", "0");
    vi.stubEnv("AI_RATE_LIMIT_GLOBAL_PER_MINUTE", "abc");
    const rules = defaultRules();
    expect(rules.map((r) => [r.scope, r.capacity])).toEqual([["user", 5], ["global", 30]]);
  });

  it("assertAiRateLimit lança erro 429 com tempo de espera", () => {
    vi.stubEnv("AI_RATE_LIMIT_USER_PER_MINUTE", "1");
    resetAiRateLimiter();
    assertAiRateLimit("u1");
    try {
      assertAiRateLimit("u1");
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AiRateLimitError);
      expect((err as AiRateLimitError).status).toBe(429);
      expect((err as AiRateLimitError).retryAfterSeconds).toBe(60);
      expect((err as Error).message).toContain("Tente novamente em 1 minuto.");
    }
  });
});
