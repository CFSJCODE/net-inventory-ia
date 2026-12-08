"use client";

import { Activity, Clock, OctagonAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { sensorMessage, sensorState, type SensorState } from "@/lib/sensor-state";

/** Cor, ícone e animação de cada estado; as cores vêm dos tokens --sensor-* de globals.css. */
const STATE_STYLE: Record<SensorState, { icon: typeof Activity; text: string; value: string; box: string; dot: string }> = {
  IDLE: { icon: Clock, text: "text-(--sensor-idle)", value: "", box: "opacity-50", dot: "bg-(--sensor-idle)" },
  READING: { icon: Activity, text: "text-(--sensor-reading)", value: "", box: "", dot: "bg-(--sensor-reading)" },
  ALERT: { icon: TriangleAlert, text: "text-(--sensor-alert)", value: "text-(--sensor-alert)", box: "animate-alert-warning", dot: "bg-(--sensor-alert) animate-dot-warning" },
  CRITICAL: { icon: OctagonAlert, text: "text-(--sensor-critical)", value: "text-(--sensor-critical)", box: "animate-alert-critical", dot: "bg-(--sensor-critical) animate-dot-critical" },
};

/**
 * Leitura de um sensor no layout de métrica do painel (rótulo pequeno + número grande), com o estado
 * IDLE / READING / ALERT / CRITICAL logo abaixo em cor + ícone + mensagem.
 */
export function SensorReading({
  label,
  value,
  unit,
  limit,
  /** Nome usado na mensagem de alerta ("Temperatura acima de 48 °C"); padrão: o rótulo. */
  subject,
}: {
  label: string;
  value: number | null;
  unit?: string;
  limit?: number | null;
  subject?: string;
}) {
  const state = sensorState(value, limit);
  const style = STATE_STYLE[state];
  const Icon = style.icon;
  const message = sensorMessage(state, { label: subject ?? label, value, unit, limit });

  return (
    <div
      data-sensor-state={state}
      className={cn("-mx-2 -my-1 flex flex-col gap-0.5 rounded-lg px-2 py-1 transition-opacity duration-300", style.box)}
    >
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
        {label}
      </span>
      <span className={cn("text-2xl font-semibold tabular-nums", style.value)}>
        {value !== null ? (
          <span key={value} className="animate-reading-in inline-block">
            {value}
            {unit && <span className="ml-0.5 text-sm font-normal text-muted-foreground">{unit}</span>}
          </span>
        ) : (
          <span className="text-base font-normal text-muted-foreground">—</span>
        )}
      </span>
      <span role={state === "CRITICAL" ? "alert" : undefined} className={cn("flex max-w-56 items-center gap-1 text-[11px] leading-tight", style.text)}>
        <Icon className="size-3 shrink-0" aria-hidden />
        {message}
      </span>
    </div>
  );
}
