"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarRange,
  Clock3,
  Database,
  LayoutDashboard,
  MessageCircle,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Waves,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyPoint, DashboardResponse, TemporalPoint } from "@/lib/analytics/dashboard";
import { formatCompactNumber, formatNumber } from "@/lib/format/number";
import AvailabilityChat from "@/components/chat/availability-chat";

type LoadState = "idle" | "loading" | "ready" | "error";

const NAV_ITEMS = [
  { label: "Resumen", icon: LayoutDashboard, href: "#overview" },
  { label: "Tendencia", icon: Activity, href: "#trend" },
  { label: "Calidad de datos", icon: Database, href: "#quality" },
  { label: "Asistente", icon: MessageCircle, href: "#assistant" },
];

function toDateInputValue(date: string): string {
  return date;
}

function granularityLabel(g: string): string {
  switch (g) {
    case "1min": return "1 min";
    case "5min": return "5 min";
    case "15min": return "15 min";
    case "1h": return "1 hora";
    case "1d": return "1 día";
    default: return g;
  }
}

function KpiSkeleton() {
  return <div className="h-[118px] animate-pulse rounded-2xl border border-[#233041] bg-[#121922]" />;
}


function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "default",
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "accent" | "good" | "warn";
}) {
  const toneClasses = {
    default: "text-slate-200 bg-[#182231] border-[#2a3a4f]",
    accent: "text-[#ff8a72] bg-[#ff441f]/10 border-[#ff441f]/30",
    good: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25",
    warn: "text-amber-300 bg-amber-500/10 border-amber-500/25",
  }[tone];
  return (
    <div className="kpi-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="label">{title}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">{value}</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">{subtitle}</p>
        </div>
        <div className={`rounded-xl border p-2.5 ${toneClasses}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

type TemporalTooltipProps = {
  active?: boolean;
  payload?: Array<{ payload: TemporalPoint }>;
};

function TemporalTooltip({ active, payload }: TemporalTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#34465c] bg-[#101720]/95 p-3 text-xs shadow-xl backdrop-blur">
      <p className="font-medium text-slate-100">{p.label} <span className="text-slate-400">(America/Bogota)</span></p>
      {p.count === 0 ? (
        <p className="mt-2 text-amber-300">Intervalo sin observaciones</p>
      ) : (
        <div className="mt-2 space-y-1 text-slate-300">
          <p>Promedio del bucket: <span className="font-semibold text-white">{formatNumber(p.avg ?? 0)}</span></p>
          <p>Mínimo: <span className="text-slate-100">{formatNumber(p.min ?? 0)}</span></p>
          <p>Máximo: <span className="text-slate-100">{formatNumber(p.max ?? 0)}</span></p>
          <p>Observaciones: <span className="text-slate-100">{formatNumber(p.count, 0)}</span></p>
        </div>
      )}
    </div>
  );
}

type DailyTooltipProps = {
  active?: boolean;
  payload?: Array<{ payload: DailyPoint }>;
};

function DailyTooltip({ active, payload }: DailyTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#34465c] bg-[#101720]/95 p-3 text-xs shadow-xl backdrop-blur">
      <p className="font-medium text-slate-100">{p.day} <span className="text-slate-400">(America/Bogota)</span></p>
      <div className="mt-2 space-y-1 text-slate-300">
        <p>Promedio diario: <span className="font-semibold text-white">{formatNumber(p.avg)}</span></p>
        <p>Mínimo: <span className="text-slate-100">{formatNumber(p.min)}</span></p>
        <p>Máximo: <span className="text-slate-100">{formatNumber(p.max)}</span></p>
        <p>Observaciones: <span className="text-slate-100">{formatNumber(p.count, 0)}</span></p>
        {p.isPartial && <p className="pt-1 text-amber-300">Día parcial / límite de rango</p>}
        {p.note && <p className="max-w-[260px] pt-1 leading-4 text-slate-400">{p.note}</p>}
      </div>
    </div>
  );
}

export default function DashboardClient() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [state, setState] = useState<LoadState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");

  const fetchMetrics = useCallback(async (from?: string, to?: string) => {
    setState("loading");
    setError(null);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const qs = params.toString();
      const res = await fetch(`/api/metrics${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      const json = (await res.json()) as DashboardResponse | { error: string };
      if (!res.ok) {
        throw new Error(("error" in json && json.error) || "No se pudieron cargar las métricas");
      }
      const payload = json as DashboardResponse;
      setData(payload);
      setFromInput(payload.range.fromDate);
      setToInput(payload.range.toDate);
      setAppliedFrom(payload.range.fromDate);
      setAppliedTo(payload.range.toDate);
      setState("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
      setState("error");
    }
  }, []);

  useEffect(() => {
    // Initial load on mount; state updates happen in async fetch callbacks.
    const timer = window.setTimeout(() => {
      void fetchMetrics();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMetrics]);

  const onApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    if (!fromInput || !toInput) {
      setError("Selecciona una fecha inicial y una fecha final.");
      return;
    }
    if (fromInput > toInput) {
      setError("La fecha inicial no puede ser mayor que la fecha final.");
      return;
    }
    if (fromInput < data.meta.datasetMinDate || toInput > data.meta.datasetMaxDate) {
      setError(`El rango debe estar dentro del periodo disponible (${data.meta.datasetMinDate} a ${data.meta.datasetMaxDate}).`);
      return;
    }
    await fetchMetrics(fromInput, toInput);
  };

  const onReset = async () => {
    if (!data) return;
    await fetchMetrics(data.meta.datasetMinDate, data.meta.datasetMaxDate);
  };

  const dailyChartData = useMemo(() => data?.dailySeries ?? [], [data]);
  const temporalChartData = useMemo(() => data?.temporalSeries ?? [], [data]);

  const isLoading = state === "loading" && !data;
  const isRefreshing = state === "loading" && !!data;

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[1600px] gap-0 lg:gap-6 lg:p-6">
        {/* Sidebar */}
        <aside className="hidden w-[260px] shrink-0 lg:block">
          <div className="panel sticky top-6 overflow-hidden">
            <div className="border-b border-[#233041] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff441f] text-white shadow-[0_8px_20px_rgba(255,68,31,0.35)]">
                  <Waves className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Rappi</p>
                  <p className="text-xs text-slate-400">Availability Intelligence</p>
                </div>
              </div>
            </div>
            <nav className="p-3">
              <p className="px-3 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Navegación</p>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 transition hover:bg-[#182231] hover:text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff6a4f]"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
            <div className="border-t border-[#233041] p-4">
              <div className="panel-muted p-3">
                <p className="text-[11px] uppercase tracking-[0.08em] text-slate-500">Zona horaria</p>
                <p className="mt-1 text-sm font-medium text-slate-200">America/Bogota (GMT-5)</p>
                <p className="mt-2 text-[11px] leading-4 text-slate-500">Todas las fechas y agregaciones se interpretan en esta zona.</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-0">
          {/* Header */}
          <header className="panel mb-6 overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-[#233041] p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff5a3a] to-[#d63a1f] text-white shadow-lg shadow-[#ff441f]/20 lg:hidden">
                  <Waves className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#ff7a61]">Rappi · Monitoreo sintético</p>
                  <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Availability Intelligence</h1>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                    Dashboard operativo para analizar la evolución temporal de la métrica <span className="font-mono text-slate-300">synthetic_monitoring_visible_stores</span>.
                    Los valores se muestran como observaciones de la métrica (sin asumir unidad no documentada).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  aria-live="polite"
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                    state === "error"
                      ? "border-red-500/25 bg-red-500/10 text-red-300"
                      : data
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                        : "border-slate-500/25 bg-slate-500/10 text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${state === "error" ? "bg-red-400" : data ? "bg-emerald-400" : "animate-pulse bg-slate-400"}`} />
                  {state === "error" ? "Error de carga" : data ? "Dataset cargado" : "Cargando dataset"}
                </span>
              </div>
            </div>

            {/* Filters */}
            <div className="p-5">
              <form onSubmit={onApply} className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:max-w-2xl xl:flex-1">
                  <label className="block">
                    <span className="label mb-2 flex items-center gap-2"><CalendarRange className="h-3.5 w-3.5" /> Fecha inicial</span>
                    <input
                      type="date"
                      className="input"
                      value={toDateInputValue(fromInput)}
                      min={data?.meta.datasetMinDate}
                      max={toInput || data?.meta.datasetMaxDate}
                      onChange={(e) => setFromInput(e.target.value)}
                      disabled={!data || isRefreshing}
                    />
                  </label>
                  <label className="block">
                    <span className="label mb-2 flex items-center gap-2"><CalendarRange className="h-3.5 w-3.5" /> Fecha final</span>
                    <input
                      type="date"
                      className="input"
                      value={toDateInputValue(toInput)}
                      min={fromInput || data?.meta.datasetMinDate}
                      max={data?.meta.datasetMaxDate}
                      onChange={(e) => setToInput(e.target.value)}
                      disabled={!data || isRefreshing}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" className="btn-primary" disabled={!data || isRefreshing}>
                    {isRefreshing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                    {isRefreshing ? "Actualizando..." : "Aplicar filtro"}
                  </button>
                  <button type="button" className="btn-secondary" onClick={onReset} disabled={!data || isRefreshing}>
                    Restablecer periodo completo
                  </button>
                </div>
              </form>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                <span>Periodo disponible: <span className="text-slate-200">{data?.meta.datasetMinDate ?? "—"} a {data?.meta.datasetMaxDate ?? "—"}</span></span>
                <span>Rango aplicado: <span className="text-slate-200">{appliedFrom || "—"} a {appliedTo || "—"}</span></span>
                {data && <span>Granularidad temporal: <span className="text-slate-200">{granularityLabel(data.range.granularity)}</span></span>}
              </div>
              {error && (
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-medium">No se pudo actualizar el dashboard</p>
                    <p className="mt-0.5 text-red-200/80">{error}</p>
                  </div>
                </div>
              )}
            </div>
          </header>

          <nav aria-label="Secciones del dashboard" className="mb-6 flex gap-2 overflow-x-auto lg:hidden">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#2a3a4f] bg-[#121922] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-[#48607e] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff6a4f]"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* KPI cards */}
          <section id="overview" aria-label="Resumen de indicadores" className="mb-6 grid scroll-mt-6 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {isLoading || !data ? (
              <>
                <KpiSkeleton /><KpiSkeleton /><KpiSkeleton /><KpiSkeleton />
              </>
            ) : data.kpis ? (
              <>
                <KpiCard
                  title="Último valor observado"
                  value={formatNumber(data.kpis.lastValue)}
                  subtitle={`Última observación: ${data.kpis.lastValueTimestampLabel}`}
                  icon={Clock3}
                  tone="accent"
                />
                <KpiCard
                  title="Promedio del periodo"
                  value={formatNumber(data.kpis.avg)}
                  subtitle={`Calculado sobre ${formatNumber(data.kpis.count, 0)} observaciones`}
                  icon={Activity}
                  tone="default"
                />
                <KpiCard
                  title="Máximo observado"
                  value={formatNumber(data.kpis.max)}
                  subtitle="Pico máximo dentro del rango seleccionado"
                  icon={TrendingUp}
                  tone="good"
                />
                <KpiCard
                  title="Mínimo observado"
                  value={formatNumber(data.kpis.min)}
                  subtitle="Valor mínimo dentro del rango seleccionado"
                  icon={TrendingDown}
                  tone="warn"
                />
              </>
            ) : (
              <div className="panel col-span-full p-8 text-center text-slate-400">No hay observaciones en el rango seleccionado.</div>
            )}
          </section>

          {/* Charts */}
          <section id="trend" aria-label="Tendencias de disponibilidad" className="mb-6 grid scroll-mt-6 grid-cols-1 gap-6 2xl:grid-cols-3">
            <div className="panel p-5 2xl:col-span-2">
              <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Evolución temporal</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Promedio por bucket ({data ? granularityLabel(data.range.granularity) : "—"}) en America/Bogota. Los cortes en la línea indican intervalos sin observaciones.
                  </p>
                </div>
                {data && (
                  <div className="rounded-lg border border-[#2a3a4f] bg-[#0f151d] px-3 py-2 text-xs text-slate-400">
                    {formatNumber(data.range.observationCount, 0)} observaciones en rango
                  </div>
                )}
              </div>

              {isLoading || !data ? (
                <div className="h-[360px] animate-pulse rounded-xl bg-[#0f151d]" />
              ) : temporalChartData.length === 0 ? (
                <div className="flex h-[360px] items-center justify-center rounded-xl border border-dashed border-[#2f3e52] bg-[#0f151d] text-sm text-slate-400">
                  No hay datos para el rango seleccionado.
                </div>
              ) : (
                <div className="h-[360px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={temporalChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="avgFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ff5a3a" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#ff5a3a" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#223042" strokeDasharray="4 4" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#8ea0b3", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#2a3a4f" }}
                        minTickGap={28}
                        tickFormatter={(v: string) => (v.length > 10 ? v.slice(5, 16) : v.slice(5))}
                      />
                      <YAxis
                        tick={{ fill: "#8ea0b3", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={72}
                        tickFormatter={(v: number) => formatCompactNumber(v)}
                      />
                      <Tooltip content={<TemporalTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="avg"
                        name="Promedio"
                        stroke="#ff5a3a"
                        strokeWidth={2}
                        fill="url(#avgFill)"
                        connectNulls={false}
                        dot={false}
                        activeDot={{ r: 4, fill: "#ff7a61", stroke: "#0b0f14", strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="panel p-5">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-white">Promedio diario</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Promedio por día (America/Bogota). Se marcan días parciales cuando aplica.
                </p>
              </div>

              {isLoading || !data ? (
                <div className="h-[360px] animate-pulse rounded-xl bg-[#0f151d]" />
              ) : dailyChartData.length === 0 ? (
                <div className="flex h-[360px] items-center justify-center rounded-xl border border-dashed border-[#2f3e52] bg-[#0f151d] text-sm text-slate-400">
                  No hay datos para el rango seleccionado.
                </div>
              ) : (
                <div className="h-[360px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyChartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="#223042" strokeDasharray="4 4" vertical={false} />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: "#8ea0b3", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#2a3a4f" }}
                        tickFormatter={(v: string) => v.slice(5)}
                        minTickGap={12}
                      />
                      <YAxis
                        tick={{ fill: "#8ea0b3", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={64}
                        tickFormatter={(v: number) => formatCompactNumber(v)}
                      />
                      <Tooltip content={<DailyTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                      <Bar dataKey="avg" name="Promedio diario" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                        {dailyChartData.map((entry) => (
                          <Cell
                            key={entry.day}
                            fill={entry.isPartial ? "#f59e0b" : "#ff5a3a"}
                            fillOpacity={entry.isPartial ? 0.85 : 0.9}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
                <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[#ff5a3a]" /> Día con observaciones en el rango</span>
                <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[#f59e0b]" /> Día parcial / límite</span>
              </div>
            </div>
          </section>

          {/* Dataset info / gaps */}
          <section id="quality" aria-label="Calidad de datos" className="grid scroll-mt-6 grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="panel p-5 xl:col-span-1">
              <div className="mb-4 flex items-center gap-2">
                <Database className="h-4 w-4 text-[#ff7a61]" />
                <h2 className="text-base font-semibold text-white">Información del dataset</h2>
              </div>
              {isLoading || !data ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[#182231]" />)}
                </div>
              ) : (
                <dl className="space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Periodo disponible</dt>
                    <dd className="text-right text-slate-100">{data.meta.datasetMinDate} a {data.meta.datasetMaxDate}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Observaciones (dataset)</dt>
                    <dd className="text-right font-medium text-slate-100">{formatNumber(data.meta.totalObservations, 0)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Filas inválidas</dt>
                    <dd className="text-right text-slate-100">{formatNumber(data.meta.invalidRows, 0)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Timestamps duplicados</dt>
                    <dd className="text-right text-slate-100">{formatNumber(data.meta.duplicateTimestamps, 0)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Valores negativos</dt>
                    <dd className="text-right text-slate-100">{formatNumber(data.meta.negativeValues, 0)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Observaciones (rango)</dt>
                    <dd className="text-right font-medium text-slate-100">{formatNumber(data.range.observationCount, 0)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Intervalos sin observaciones</dt>
                    <dd className="text-right text-slate-100">{formatNumber(data.range.gapCount, 0)} <span className="text-slate-500">(rango)</span> / {formatNumber(data.meta.totalGaps, 0)} <span className="text-slate-500">(total)</span></dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#1d2835] pb-3">
                    <dt className="text-slate-400">Zona horaria</dt>
                    <dd className="text-right text-slate-100">America/Bogota (GMT-5)</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-slate-400">Métrica</dt>
                    <dd className="text-right font-mono text-[11px] leading-5 text-slate-300">{data.meta.metricName}</dd>
                  </div>
                </dl>
              )}
            </div>

            <div className="panel p-5 xl:col-span-2">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-[#ff7a61]" />
                    <h2 className="text-base font-semibold text-white">Intervalos sin observaciones (rango seleccionado)</h2>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    Se listan gaps detectados por diferencia temporal entre observaciones consecutivas (&gt; 60 s). No se infiere causa.
                  </p>
                </div>
                {data && (
                  <span className="inline-flex w-fit items-center rounded-full border border-[#314258] bg-[#111821] px-2.5 py-1 text-xs text-slate-300">
                    {data.gaps.length} intervalo(s)
                  </span>
                )}
              </div>

              {isLoading || !data ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[#182231]" />)}
                </div>
              ) : data.gaps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2f3e52] bg-[#0f151d] p-6 text-sm text-slate-400">
                  No se detectaron intervalos sin observaciones dentro del rango seleccionado.
                </div>
              ) : (
                <div className="overflow-auto rounded-xl border border-[#233041]">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-[#101720] text-xs uppercase tracking-[0.06em] text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">Inicio (última obs. antes del gap)</th>
                        <th className="px-4 py-3 font-medium">Fin (siguiente obs.)</th>
                        <th className="px-4 py-3 font-medium">Duración</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1d2835] bg-[#0f151d]">
                      {data.gaps.slice(0, 12).map((gap) => (
                        <tr key={`${gap.startTimestamp}-${gap.endTimestamp}`} className="hover:bg-[#141c27]">
                          <td className="px-4 py-3 font-mono text-xs text-slate-300">{gap.startLabel}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-300">{gap.endLabel}</td>
                          <td className="px-4 py-3 text-slate-200">{formatNumber(gap.durationMinutes, 0)} min <span className="text-slate-500">({formatNumber(gap.durationSeconds, 0)} s)</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {data.gaps.length > 12 && (
                    <div className="border-t border-[#233041] bg-[#101720] px-4 py-2 text-xs text-slate-400">
                      Mostrando 12 de {data.gaps.length} intervalos detectados en el rango.
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          <div id="assistant" className="scroll-mt-6">
            <AvailabilityChat
              range={{ fromDate: appliedFrom, toDate: appliedTo }}
              enabled={!!data && !!appliedFrom && !!appliedTo}
            />
          </div>

          {/* Notes / disclaimers */}
          <section className="mt-6 panel p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg border border-[#3a2a1f] bg-[#2a1a12] p-2 text-[#ff9a83]">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">Notas y limitaciones de interpretación</h2>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-400">
                  <li><span className="text-slate-300">Métrica:</span> {data?.meta.metricDisclaimer ?? "Métrica sintética de monitoreo. El valor se muestra como observación de la métrica; no representa cantidad confirmada de tiendas."}</li>
                  <li><span className="text-slate-300">Huecos:</span> {data?.meta.gapsDisclaimer ?? "Los intervalos sin observaciones no implican por sí solos fallas del servicio ni interrupciones programadas."}</li>
                  <li><span className="text-slate-300">Unidad:</span> el dataset no documenta una unidad de medida para <span className="font-mono text-slate-300">value</span>; el dashboard evita asumirla.</li>
                  <li><span className="text-slate-300">Zona horaria:</span> todos los filtros, agregaciones y etiquetas usan <span className="text-slate-200">America/Bogota (GMT-5)</span>.</li>
                </ul>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
