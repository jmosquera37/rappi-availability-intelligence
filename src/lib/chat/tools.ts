import { tool, type ToolSet } from "ai";
import type { AvailabilityPoint } from "@/lib/data/types";
import type { LoadResult } from "@/lib/data/load-availability";
import {
  createChatAnalytics,
  dateRangeInputSchema,
  gapsInputSchema,
  trendInputSchema,
  type SelectedDateRange,
} from "@/lib/chat/analytics-tools";

export function createAvailabilityTools(
  points: AvailabilityPoint[],
  stats: LoadResult["stats"],
  selectedRange: SelectedDateRange,
  onExecute: () => boolean,
) {
  const analytics = createChatAnalytics(points, stats, selectedRange);
  const executeWithinBudget = <TInput, TOutput>(
    execute: (input: TInput) => TOutput,
  ) => (input: TInput): TOutput | { error: string } => {
    if (!onExecute()) return { error: "Se alcanzó el máximo de consultas estadísticas para este turno. Responde usando los resultados ya disponibles." };
    return execute(input);
  };

  return {
    getOverview: tool({
      description: "Obtiene promedio, mediana, mínimo, máximo, última observación y cantidad de observaciones para un rango. Úsala antes de afirmar cifras globales o del periodo.",
      inputSchema: dateRangeInputSchema,
      execute: executeWithinBudget(analytics.getOverview),
    }),
    getDailySummary: tool({
      description: "Devuelve promedio, mínimo, máximo y cantidad observada por cada día calendario en America/Bogota. Úsala para comparar días o buscar el mayor promedio diario.",
      inputSchema: dateRangeInputSchema,
      execute: executeWithinBudget(analytics.getDailySummary),
    }),
    getTrend: tool({
      description: "Analiza la evolución de la métrica por buckets temporales y devuelve variaciones entre el primero y el último. Usa un rango más específico si el usuario pregunta por un día concreto.",
      inputSchema: trendInputSchema,
      execute: executeWithinBudget(analytics.getTrend),
    }),
    getDataQuality: tool({
      description: "Consulta conteos reales del dataset: registros, observaciones válidas, filas inválidas, timestamps duplicados e intervalos sin observaciones. Distingue calidad del dataset completo y del rango activo.",
      inputSchema: dateRangeInputSchema,
      execute: executeWithinBudget(analytics.getDataQuality),
    }),
    getGaps: tool({
      description: "Encuentra intervalos mayores a 60 segundos entre observaciones consecutivas, ordenados por duración. No permite inferir la causa del intervalo.",
      inputSchema: gapsInputSchema,
      execute: executeWithinBudget(analytics.getGaps),
    }),
  } satisfies ToolSet;
}
