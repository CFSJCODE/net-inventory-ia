"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Radar, RefreshCw, Route, Settings2 } from "lucide-react";
import { toast } from "sonner";
import {
  getGlobalStatus,
  getGlobalStatusDetail,
  refreshGlobalStatusNow,
  type GlobalStatusData,
  type StatusComponentRow,
  type StatusIncidentRow,
  type StatusServiceDetail,
  type StatusServiceRow,
  type StatusTargetRow,
} from "@/app/actions/global-status-actions";
import { useCan } from "@/components/auth/user-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CATEGORY_LABEL, CATEGORY_ORDER } from "@/lib/global-status/catalog";
import type { ServiceCategory, ServiceStatus } from "@/lib/global-status/types";
import { formatDateTime, formatRelativeTime } from "@/lib/format-time";
import { cn } from "@/lib/utils";
import { formatLatency, formatPercent, formatUptime, isWorseThanOfficial } from "./format";
import { BgpRoute, PhaseChart, RouteSection, VantageList } from "./detail-sections";
import { ProbeTimeline } from "./probe-timeline";
import { DiagnosisBar } from "./diagnosis-bar";
import { InternetHealthBar } from "./internet-health-bar";
import { RegionalBar } from "./regional-bar";
import { TransitSection } from "./transit-section";
import { ThroughputSection } from "./throughput-section";
import { StatusConfigSheet } from "./status-config-sheet";
import { Sparkline } from "./sparkline";
import { HTTP_PHASE_STYLE, IMPACT_LABEL, IMPACT_STATUS, SERVICE_STATUS_STYLE, STATUS_DOT_PULSE, incidentStateLabel } from "./status-style";
import { INTERNET_CATEGORY, REGIONAL_CATEGORY, rememberSeen, transitionNotices, type Notice, type SeenStatus } from "./transitions";

function StatusPill({ status, className }: { status: ServiceStatus; className?: string }) {
  const style = SERVICE_STATUS_STYLE[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", style.badge, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot, STATUS_DOT_PULSE[status])} />
      {style.label}
    </Badge>
  );
}

/** Quedas ficam 15 s na tela; os outros avisos, o tempo padrão. */
function showNotice(notice: Notice) {
  toast[notice.tone](notice.title, { description: notice.description, ...(notice.long ? { duration: 15_000 } : {}) });
}

/**
 * Avisa na tela quando um serviço muda para pior (ou volta) entre duas consultas, e quando a conexão
 * do próprio servidor cai ou volta. As regras estão em `transitions.ts`.
 */
function useTransitionToasts(data: GlobalStatusData | undefined) {
  const previous = useRef<SeenStatus | null>(null);
  useEffect(() => {
    if (!data) return;
    if (previous.current) transitionNotices(previous.current, data).forEach(showNotice);
    previous.current = rememberSeen(previous.current, data);
  }, [data]);
}

const COUNTERS: { label: string; statuses: ServiceStatus[]; tone: ServiceStatus }[] = [
  { label: "Operando", statuses: ["OK"], tone: "OK" },
  { label: "Degradados", statuses: ["DEGRADED"], tone: "DEGRADED" },
  { label: "Fora do ar", statuses: ["DOWN"], tone: "DOWN" },
  { label: "Manutenção ou sem dados", statuses: ["MAINTENANCE", "UNKNOWN"], tone: "MAINTENANCE" },
];

function Counters({ services }: { services: StatusServiceRow[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {COUNTERS.map((c) => {
        const n = services.filter((s) => c.statuses.includes(s.status)).length;
        const style = SERVICE_STATUS_STYLE[c.tone];
        return (
          <Card key={c.label} size="sm">
            <CardContent className="flex items-center gap-3">
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", n ? style.dot : "bg-zinc-700")} />
              <div className="min-w-0">
                <div className={cn("font-mono text-2xl leading-none font-semibold tabular-nums", n ? style.text : "text-muted-foreground")}>{n}</div>
                <div className="mt-1 truncate text-xs text-muted-foreground">{c.label}</div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

/** Faixa "ao vivo" com os incidentes abertos; rola sozinha e para ao passar o mouse. */
function IncidentTicker({ incidents, external, onOpen }: { incidents: StatusIncidentRow[]; external: ReadonlySet<string>; onOpen: (slug: string) => void }) {
  if (!incidents.length) {
    return (
      <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-2.5 text-sm text-muted-foreground">
        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
        Nenhum incidente aberto nos provedores monitorados nem detectado pelas medições.
      </div>
    );
  }
  const item = (i: StatusIncidentRow, copy: number) => {
    // Mudança de rota é aviso, não falha: cor neutra.
    // Incidente oficial de um serviço que as medições daqui veem normal: azul, sem cara de falha.
    const externalOnly = i.origin !== "DETECTED" && external.has(i.serviceSlug);
    const style = SERVICE_STATUS_STYLE[i.origin === "ROUTE" ? "UNKNOWN" : externalOnly ? "MAINTENANCE" : (IMPACT_STATUS[i.impact] ?? "DEGRADED")];
    return (
      <button
        key={`${copy}-${i.id}`}
        type="button"
        onClick={() => onOpen(i.serviceSlug)}
        className="flex shrink-0 items-center gap-2 px-4 text-left hover:text-foreground"
        tabIndex={copy ? -1 : 0}
        aria-hidden={copy ? true : undefined}
      >
        {/* Detectado pelas medições daqui: radar; publicado pela fonte: o ponto de sempre. */}
        {i.origin === "DETECTED" ? (
          <Radar className={cn("size-3.5 shrink-0", style.text)} aria-label="Detectado pelas medições deste servidor" />
        ) : i.origin === "ROUTE" ? (
          <Route className={cn("size-3.5 shrink-0", style.text)} aria-label="A rota até o serviço mudou" />
        ) : (
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
        )}
        <span className="font-medium text-foreground">{i.serviceName}</span>
        <span className="max-w-[28rem] truncate">{i.title}</span>
        {externalOnly && <span className={cn("text-xs", style.text)}>· sem impacto aqui</span>}
        <span className="text-xs">· {formatRelativeTime(i.startedAt)}</span>
      </button>
    );
  };
  // Conteúdo duplicado para a rolagem emendar; a duração cresce com o número de itens.
  const duration = Math.max(30, incidents.length * 12);
  return (
    <div className="flex items-center overflow-hidden rounded-xl border bg-card text-sm text-muted-foreground">
      <span className="z-10 flex shrink-0 items-center gap-2 self-stretch border-r bg-card px-3 text-xs font-semibold tracking-wide text-red-400">
        <span className="h-1.5 w-1.5 animate-dot-critical rounded-full bg-red-500" />
        AO VIVO · {incidents.length}
      </span>
      <div className="group relative min-w-0 flex-1 overflow-hidden py-2.5 motion-reduce:overflow-x-auto">
        <div
          className="flex w-max [animation:status-ticker_var(--ticker-duration)_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:[animation:none]"
          style={{ "--ticker-duration": `${duration}s` } as CSSProperties}
        >
          {incidents.map((i) => item(i, 0))}
          {incidents.map((i) => item(i, 1))}
        </div>
      </div>
    </div>
  );
}

/** Um número medido: o rótulo em cima, o valor com a unidade embaixo. */
function Reading({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("shrink-0", className)}>
      <div>{label}</div>
      <div className="text-sm font-medium text-foreground tabular-nums">{value}</div>
    </div>
  );
}

/** Frase sob o nome do serviço: a do provedor quando há fonte oficial, senão o que as medições dizem. */
function cardDescription(service: StatusServiceRow): string {
  if (service.hasSource) return service.lastError && service.status === "UNKNOWN" ? service.lastError : service.officialStatus ?? "Aguardando a primeira consulta…";
  if (!service.measuredStatus) return "Aguardando a primeira medição…";
  if (service.measuredStatus === "OK") return "Respondendo às medições deste servidor.";
  return service.measuredReason ?? SERVICE_STATUS_STYLE[service.measuredStatus].label;
}

/** Incidente que o provedor declara, mas que as medições daqui não sentem (outra região, outro produto). */
function ExternalIncidentBadge() {
  return (
    <Badge
      variant="outline"
      className={cn("font-normal", SERVICE_STATUS_STYLE.MAINTENANCE.badge)}
      title="O provedor declara um problema, mas as medições deste servidor estão normais: não afeta a sua navegação."
    >
      Incidente externo · sem impacto aqui
    </Badge>
  );
}

/** O estado oficial ao lado do medido e, quando a medição não está normal, o motivo. Só com fonte oficial. */
function OfficialAndMeasured({ service }: { service: StatusServiceRow }) {
  const measured = service.measuredStatus;
  if (!service.hasSource || !measured) return null;
  const official = service.officialState ?? "UNKNOWN";
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>
          oficial: <span className={SERVICE_STATUS_STYLE[official].text}>{SERVICE_STATUS_STYLE[official].label}</span> · medido:{" "}
          <span className={SERVICE_STATUS_STYLE[measured].text}>{SERVICE_STATUS_STYLE[measured].label}</span>
        </span>
        {isWorseThanOfficial(service.officialState, measured) && (
          <Badge variant="outline" className={cn("font-normal", SERVICE_STATUS_STYLE.DEGRADED.badge)}>
            Sem aviso oficial
          </Badge>
        )}
        {service.externalIncident && <ExternalIncidentBadge />}
      </div>
      {/* Sem fonte oficial o motivo já está na frase sob o nome; aqui ele não se repete. */}
      {measured !== "OK" && service.measuredReason && (
        <p className={cn("line-clamp-2", measured !== "UNKNOWN" && SERVICE_STATUS_STYLE[measured].text)}>{service.measuredReason}</p>
      )}
    </>
  );
}

/** Barra proporcional dos componentes que a fonte oficial publica: verde = normais, demais cores = afetados. */
function ComponentsBar({ counts }: { counts: StatusServiceRow["componentCounts"] }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return null;
  const affected = total - counts.OK;
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
        {(["OK", "MAINTENANCE", "DEGRADED", "DOWN"] as ServiceStatus[]).map((s) =>
          counts[s] ? <span key={s} className={SERVICE_STATUS_STYLE[s].dot} style={{ width: `${(counts[s] / total) * 100}%` }} /> : null,
        )}
      </div>
      <span className="shrink-0 tabular-nums">{affected ? `${affected} de ${total} afetados` : `${total} componentes ok`}</span>
    </div>
  );
}

function openIncidentsText(open: number): string {
  if (!open) return "Sem incidentes abertos";
  const plural = open > 1 ? "s" : "";
  return `${open} incidente${plural} aberto${plural}`;
}

/** `measuring` = as medições deste servidor estão ligadas; sem elas o card mostra só o que a fonte oficial publica. */
function ServiceCard({ service, measuring, onOpen }: { service: StatusServiceRow; measuring: boolean; onOpen: () => void }) {
  const style = SERVICE_STATUS_STYLE[service.status];
  return (
    <Card
      size="sm"
      className={cn(
        "relative card-interactive hover:ring-primary/40",
        service.status === "DOWN" && "ring-red-900 animate-alert-critical",
        service.status === "DEGRADED" && "animate-alert-warning",
      )}
    >
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <button type="button" onClick={onOpen} className="truncate text-left after:absolute after:inset-0">
            {service.name}
          </button>
          <StatusPill status={service.status} />
        </CardTitle>
        <CardDescription className="line-clamp-1">{cardDescription(service)}</CardDescription>
      </CardHeader>
      {/* flex-1: o card estica até a altura da fileira e o rodapé (mt-auto) fica embaixo, alinhado com os vizinhos. */}
      <CardContent className="flex flex-1 flex-col gap-2 text-xs text-muted-foreground">
        {measuring && (
          <>
            <div className="flex items-end gap-2">
              <Reading label="Latência" value={formatLatency(service.latencyMs)} />
              {service.spark ? (
                <Sparkline series={service.spark} label={`Latência de ${service.name} nas últimas 24 h`} className="h-8 min-w-0 flex-1" />
              ) : (
                <span className="flex h-8 min-w-0 flex-1 items-center justify-center text-center">Coletando medições…</span>
              )}
              <Reading label="Disponibilidade 24 h" value={formatUptime(service.uptime24h)} className="text-right" />
            </div>
            <OfficialAndMeasured service={service} />
          </>
        )}
        <ComponentsBar counts={service.componentCounts} />
        {service.problemComponents.length > 0 && (
          <ul className="flex flex-col gap-0.5">
            {service.problemComponents.slice(0, 3).map((c) => (
              <li key={`${c.groupName}-${c.name}`} className="flex items-center gap-1.5 truncate">
                <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", SERVICE_STATUS_STYLE[c.status].dot)} />
                <span className="truncate">{c.name}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          {service.hasSource ? (
            <span className={cn(service.openIncidents ? (service.externalIncident ? SERVICE_STATUS_STYLE.MAINTENANCE.text : style.text) : undefined)}>
              {openIncidentsText(service.openIncidents)}
              {service.externalIncident && service.openIncidents > 0 && " · sem impacto aqui"}
            </span>
          ) : (
            <span>Só medições deste servidor</span>
          )}
          <span title={service.lastCheckAt ? formatDateTime(service.lastCheckAt) : undefined}>
            {service.lastCheckAt ? formatRelativeTime(service.lastCheckAt) : "—"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/** Um número medido dentro de uma linha: "mediana 24 h 12 ms". */
function InlineReading({ label, value }: { label: string; value: string }) {
  return (
    <span>
      {label} <span className="font-medium text-foreground tabular-nums">{value}</span>
    </span>
  );
}

/** Parcelas da última medição HTTP numa barra só: onde o tempo foi gasto até o primeiro byte. */
function HttpPhases({ last }: { last: NonNullable<StatusTargetRow["last"]> }) {
  const phases = HTTP_PHASE_STYLE.map((p) => ({ ...p, ms: last[p.key] }));
  const total = phases.reduce((sum, p) => sum + Math.max(p.ms ?? 0, 0), 0);
  if (!phases.some((p) => p.ms !== null) && last.httpStatus === null) return null;
  return (
    <div className="flex flex-col gap-2">
      {total > 0 && (
        // As cores de gráfico do tema são tons vizinhos: o intervalo entre as parcelas é o que as separa.
        <div className="flex h-1.5 gap-px overflow-hidden rounded-full bg-muted" aria-hidden>
          {phases.map((p) => (p.ms && p.ms > 0 ? <span key={p.key} className={p.bar} style={{ width: `${(p.ms / total) * 100}%` }} /> : null))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
        {phases.map((p) => (
          <span key={p.key} className="flex items-center gap-1.5">
            {/* Um pedaço da barra, não o ponto redondo: nesta página o ponto é sempre um estado. */}
            <span className={cn("h-1.5 w-3 shrink-0 rounded-full", p.bar)} />
            <InlineReading label={p.label} value={formatLatency(p.ms)} />
          </span>
        ))}
        {last.httpStatus !== null && <span className="tabular-nums">HTTP {last.httpStatus}</span>}
      </div>
    </div>
  );
}

function certificateText(days: number): string {
  if (days < 0) return "Certificado vencido";
  const whole = Math.floor(days);
  return `Certificado vence em ${whole.toLocaleString("pt-BR")} dia${whole === 1 ? "" : "s"}`;
}

/** Medições feitas por este servidor, um item por alvo, na ordem do catálogo. */
function TargetList({ targets }: { targets: StatusTargetRow[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Medições daqui</h3>
      {!targets.length && <p className="text-xs text-muted-foreground">Nenhuma medição configurada para este serviço.</p>}
      {targets.map((t) => {
        const style = SERVICE_STATUS_STYLE[t.status];
        const reason = t.status !== "OK" ? t.statusReason ?? t.lastError : null;
        return (
          <div key={t.key} className="flex flex-col gap-2 rounded-lg border p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="shrink-0 font-medium text-foreground">{t.label}</span>
                <span className="truncate text-muted-foreground" title={t.address}>
                  {t.address}
                </span>
              </div>
              <span className={cn("shrink-0", style.text)}>{style.label}</span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
              <InlineReading label="agora" value={formatLatency(t.lastLatencyMs)} />
              <InlineReading label="mediana 24 h" value={formatLatency(t.p50Ms)} />
              <InlineReading label="p95 24 h" value={formatLatency(t.p95Ms)} />
              <InlineReading label="disponibilidade 24 h" value={formatUptime(t.uptime24h)} />
              <InlineReading label="30 dias" value={formatUptime(t.uptime30d)} />
            </div>
            {t.spark ? (
              <Sparkline series={t.spark} label={`Latência de ${t.label} (${t.address}) nas últimas 24 h`} className="h-10" />
            ) : (
              <p className="text-muted-foreground">Coletando medições…</p>
            )}
            {t.kind === "HTTP" && t.last && <HttpPhases last={t.last} />}
            {t.kind === "ICMP" && t.last && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                <InlineReading label="perda" value={formatPercent(t.last.lossPct, 1)} />
                <InlineReading label="jitter" value={formatLatency(t.last.jitterMs)} />
              </div>
            )}
            {t.last && t.last.certDays !== null && <p className="text-muted-foreground">{certificateText(t.last.certDays)}</p>}
            {reason && <p className={cn(t.status === "UNKNOWN" ? "text-muted-foreground" : style.text)}>{reason}</p>}
            {t.last && (
              <p className="text-muted-foreground" title={formatDateTime(t.last.at)}>
                medido {formatRelativeTime(t.last.at)}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}

function IncidentList({ incidents }: { incidents: StatusIncidentRow[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Incidentes (últimos 30 dias)</h3>
      {!incidents.length && <p className="text-xs text-muted-foreground">Nenhum incidente registrado.</p>}
      {incidents.map((i) => (
        <div key={i.id} className="rounded-lg border p-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <span className="font-medium text-foreground">{i.url ? <a href={i.url} target="_blank" rel="noreferrer" className="hover:underline">{i.title}</a> : i.title}</span>
            {/* Mudança de rota é aviso, não falha: sem o selo de estado. */}
            {i.origin !== "ROUTE" && <StatusPill status={i.resolvedAt ? "OK" : IMPACT_STATUS[i.impact] ?? "DEGRADED"} className="shrink-0" />}
          </div>
          <div className="mt-1 text-muted-foreground">
            {i.origin === "DETECTED" && (
              <span className="inline-flex items-center gap-1">
                <Radar className="size-3" /> Detectado ·{" "}
              </span>
            )}
            {i.origin === "ROUTE" && (
              <span className="inline-flex items-center gap-1">
                <Route className="size-3" /> Rota ·{" "}
              </span>
            )}
            {i.origin !== "ROUTE" && <>{IMPACT_LABEL[i.impact] ?? i.impact} · {incidentStateLabel(i.state)} · </>}início {formatDateTime(i.startedAt)}
            {i.resolvedAt && <> · resolvido {formatDateTime(i.resolvedAt)}</>}
          </div>
          {i.affected && <div className="mt-1 line-clamp-2 text-muted-foreground">{i.affected}</div>}
        </div>
      ))}
    </section>
  );
}

/** Componentes agrupados; por padrão só os afetados (a Cloudflare tem centenas). */
function ComponentList({ components }: { components: StatusComponentRow[] }) {
  const [showAll, setShowAll] = useState(false);
  const problems = components.filter((c) => c.status !== "OK");
  const visible = showAll ? components : problems;
  const groups = new Map<string, StatusComponentRow[]>();
  for (const c of visible) {
    const key = c.groupName ?? "";
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">
          Componentes {components.length ? `(${problems.length} de ${components.length} afetados)` : ""}
        </h3>
        {components.length > 0 && (
          <Button variant="ghost" size="xs" onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Só os afetados" : "Mostrar todos"}
          </Button>
        )}
      </div>
      {!components.length && <p className="text-xs text-muted-foreground">Esta fonte não publica componentes.</p>}
      {components.length > 0 && !visible.length && <p className="text-xs text-muted-foreground">Todos os componentes operando normalmente.</p>}
      {Array.from(groups.entries()).map(([group, items]) => (
        <div key={group} className="flex flex-col gap-1">
          {group && <div className="text-xs font-medium text-muted-foreground">{group}</div>}
          {items.map((c) => (
            <div key={`${group}-${c.name}`} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate">{c.name}</span>
              <span className={cn("shrink-0", SERVICE_STATUS_STYLE[c.status].text)}>{SERVICE_STATUS_STYLE[c.status].label}</span>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

/** Cabeçalho do detalhe: nome, estado, frase oficial e links. */
function ServiceDetailHeader({ service }: { service: StatusServiceRow }) {
  return (
    <SheetHeader>
      <SheetTitle className="flex items-center gap-2">
        {service.name}
        <StatusPill status={service.status} />
      </SheetTitle>
      <SheetDescription>
        {service.hasSource ? (
          <>
            {service.officialStatus ?? "Sem resposta da fonte oficial ainda."}
            {service.lastCheckAt && <> · consultado {formatRelativeTime(service.lastCheckAt)}</>}
            {service.externalIncident && <> · as medições deste servidor estão normais: o incidente não afeta a sua navegação.</>}
          </>
        ) : (
          "Sem fonte oficial de status: o estado vem das medições deste servidor."
        )}
      </SheetDescription>
      {service.pageUrl && (
        <a href={service.pageUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-xs text-primary hover:underline">
          Página oficial de status <ExternalLink className="size-3" />
        </a>
      )}
      {service.lastError && <p className="text-xs text-amber-400">Última consulta falhou: {service.lastError}</p>}
    </SheetHeader>
  );
}

/** Corpo do detalhe: medições, rotas, incidentes e componentes, conforme o que o serviço tem. */
function ServiceDetailBody({ service, measuring, data }: { service: StatusServiceRow; measuring: boolean; data: StatusServiceDetail }) {
  return (
    <>
      {/* A faixa "Internet no Brasil" é a visão de fora: não tem medições daqui. */}
      {measuring && service.category !== REGIONAL_CATEGORY && <TargetList targets={data.targets} />}
      {/* Fase 6: as quatro leituras no mesmo relógio, só para serviços com HTTPS medido. */}
      {measuring && data.targets.some((t) => t.kind === "HTTP") && <ProbeTimeline key={`timeline-${service.slug}`} slug={service.slug} vantages={data.vantages} />}
      {measuring && data.vantages && <VantageList vantages={data.vantages} />}
      {measuring && data.phases && <PhaseChart phases={data.phases} />}
      {data.bgp && <BgpRoute bgp={data.bgp} />}
      {(data.traceable || data.route) && <RouteSection key={`route-${service.slug}`} slug={service.slug} route={data.route} />}
      {/* Sem fonte oficial só há os incidentes detectados pelas medições, e nenhum componente publicado. */}
      {(service.hasSource || data.incidents.length > 0) && <IncidentList incidents={data.incidents} />}
      {/* key: volta para "só os afetados" ao trocar de serviço. */}
      {service.hasSource && <ComponentList key={`components-${service.slug}`} components={data.components} />}
    </>
  );
}

function ServiceDetailSheet({ service, measuring, onClose }: { service: StatusServiceRow | null; measuring: boolean; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["global-status-detail", service?.slug],
    queryFn: () => getGlobalStatusDetail(service!.slug),
    enabled: !!service,
    refetchInterval: 30_000,
  });

  return (
    <Sheet open={!!service} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {service && (
          <>
            <ServiceDetailHeader service={service} />

            <div className="flex flex-col gap-6 px-4 pb-6">
              {isLoading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
              {data && <ServiceDetailBody service={service} measuring={measuring} data={data} />}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function GlobalStatusPanel() {
  const queryClient = useQueryClient();
  const canRefresh = useCan("network.operate");
  const canConfigure = useCan("settings.manage");
  const [configOpen, setConfigOpen] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ["global-status"], queryFn: () => getGlobalStatus(), refetchInterval: 30_000 });
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  useTransitionToasts(data);

  const refresh = useMutation({
    mutationFn: refreshGlobalStatusNow,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["global-status"] });
      queryClient.invalidateQueries({ queryKey: ["global-status-detail"] });
    },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading || !data) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Carregando status…
      </div>
    );
  }

  const services = data.services;
  const lastCheck = services.map((s) => s.lastCheckAt).filter(Boolean).sort().at(-1);
  const internet = services.filter((s) => s.category === INTERNET_CATEGORY);
  const regional = services.filter((s) => s.category === REGIONAL_CATEGORY);
  // Contadores e cards só dos provedores: a conexão do servidor e a visão de fora ficam nas duas faixas.
  const providers = services.filter((s) => s.category !== INTERNET_CATEGORY && s.category !== REGIONAL_CATEGORY);
  const externalSlugs = new Set(services.filter((s) => s.externalIncident).map((s) => s.slug));
  const byCategory = CATEGORY_ORDER.map((cat) => [cat, providers.filter((s) => s.category === cat)] as [ServiceCategory, StatusServiceRow[]]).filter(([, list]) => list.length);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {data.probes
            ? "Status oficial de cada provedor, consultado a cada 2 minutos, e medições feitas por este servidor (HTTP, TCP, ping e DNS)."
            : "Status oficial publicado por cada provedor, consultado pelo servidor a cada 2 minutos. As medições deste servidor estão desligadas."}
          {lastCheck && <> Última consulta {formatRelativeTime(lastCheck)}.</>}
        </p>
        <div className="flex shrink-0 gap-2">
          {canConfigure && (
            <Button variant="outline" size="sm" onClick={() => setConfigOpen(true)}>
              <Settings2 />
              Configurar
            </Button>
          )}
          {canRefresh && (
            <Button variant="outline" size="sm" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
              {refresh.isPending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Atualizar agora
            </Button>
          )}
        </div>
      </div>

      <InternetHealthBar services={internet} connectivity={data.connectivity} onOpen={setOpenSlug} />
      <RegionalBar services={regional} onOpen={setOpenSlug} />
      <Counters services={providers} />
      <DiagnosisBar data={data} onOpen={setOpenSlug} />
      <IncidentTicker incidents={data.incidents} external={externalSlugs} onOpen={setOpenSlug} />

      {byCategory.map(([category, list]) => (
        <section key={category} className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">{CATEGORY_LABEL[category]}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => (
              <ServiceCard key={s.slug} service={s} measuring={data.probes} onOpen={() => setOpenSlug(s.slug)} />
            ))}
          </div>
        </section>
      ))}

      {data.probes && <TransitSection onOpen={setOpenSlug} />}
      {data.probes && <ThroughputSection />}

      <ServiceDetailSheet service={services.find((s) => s.slug === openSlug) ?? null} measuring={data.probes} onClose={() => setOpenSlug(null)} />
      {canConfigure && <StatusConfigSheet open={configOpen} onClose={() => setConfigOpen(false)} />}
    </>
  );
}
