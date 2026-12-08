/**
 * Estados visuais de uma leitura de sensor (temperatura, CPU, memória…), iguais em todo o painel:
 *
 * - IDLE      cinza #808080, 50% de opacidade: ainda não há leitura.
 * - READING   azul #0080FF: leitura válida dentro do normal (entra com fade suave).
 * - ALERT     amarelo #FFC83D, pulso suave de 1,2 s: a partir de 80% do limite.
 * - CRITICAL  vermelho #FF1744, pulsação rápida de 0,6 s: no limite ou acima dele.
 *
 * As cores e animações ficam em globals.css (--sensor-* e animate-*); aqui só a regra.
 */
export type SensorState = "IDLE" | "READING" | "ALERT" | "CRITICAL";

/** Fração do limite a partir da qual a leitura vira alerta (mesmo critério do Switch Health). */
export const SENSOR_ALERT_RATIO = 0.8;

export function sensorState(value: number | null | undefined, limit?: number | null): SensorState {
  if (value === null || value === undefined || !Number.isFinite(value)) return "IDLE";
  if (limit === null || limit === undefined || !(limit > 0)) return "READING";
  if (value >= limit) return "CRITICAL";
  if (value >= limit * SENSOR_ALERT_RATIO) return "ALERT";
  return "READING";
}

/** Mensagem curta que acompanha a cor: o estado nunca é comunicado só por cor. */
export function sensorMessage(
  state: SensorState,
  { label, value, unit = "", limit }: { label: string; value?: number | null; unit?: string; limit?: number | null },
): string {
  const fmt = (n: number) => `${n}${unit ? ` ${unit}` : ""}`;
  switch (state) {
    case "IDLE":
      return "Aguardando leitura";
    case "READING":
      return "Leitura normal";
    case "ALERT":
      return limit ? `${label} acima de ${fmt(Math.round(limit * SENSOR_ALERT_RATIO))}` : `${label} em atenção`;
    case "CRITICAL":
      return value !== null && value !== undefined && limit
        ? `${label} crítica: ${fmt(value)} (limite ${fmt(limit)}) — ação imediata`
        : `${label} crítica — ação imediata`;
  }
}
