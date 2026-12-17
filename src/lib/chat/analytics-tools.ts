import { aggregateByGranularity, aggregateDailyAverage } from "@/lib/analytics/aggregate";
import { detectObservationGaps } from "@/lib/analytics/gaps";
import { computeDataQuality, computeKpis } from "@/lib/analytics/kpis";
import { filterByRange } from "@/lib/analytics/time-series";
import { getDatasetDateBounds, parseBogotaDateRange, pickGranularity } from "@/lib/analytics/dashboard";
import { formatDateTimeBogota } from "@/lib/format/date";
import type { AvailabilityPoint, Granularity } from "@/lib/data/types";
import type { LoadResult } from "@/lib/data/load-availability";
import { z } from "zod";

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const dateSchema = z.string().refine(isCalendarDate, "Usa una fecha válida con formato YYYY-MM-DD.");

export const dateRangeInputSchema = z.object({
  fromDate: dateSchema.optional().describe("Fecha inicial inclusiva en formato YYYY-MM-DD; si no se especifica, usa el inicio del rango activo."),
  toDate: dateSchema.optional().describe("Fecha final inclusiva en formato YYYY-MM-DD; si no se especifica, usa el final del rango activo."),
}).strict();

export const trendInputSchema = dateRangeInputSchema.extend({
  granularity: z.enum(["5min", "15min", "1h"]).optional().describe("Resolución temporal. Elige automáticamente si no se indica."),
}).strict();

export const gapsInputSchema = dateRangeInputSchema.extend({
  limit: z.number().int().min(1).max(10).optional().describe("Máximo de intervalos más largos que se devolverán (1 a 10)."),
}).strict();

export type SelectedDateRange = { fromDate: string; toDate: string };
type DateRangeInput = z.infer<typeof dateRangeInputSchema>;
type TrendInput = z.infer<typeof trendInputSchema>;
type GapsInput = z.infer<typeof gapsInputSchema>;
type ToolError = { error: string };

type ResolvedRange = {
  fromDate: string;
  toDate: string;
  fromMs: number;
  toMs: number;
  points: AvailabilityPoint[];
};

export function createChatAnalytics(
  points: AvailabilityPoint[],
  stats: LoadResult["stats"],
  selectedRange: SelectedDateRange,
) {
  const bounds = getDatasetDateBounds(points);

  function resolveRange(input: DateRangeInput): ResolvedRange | ToolError {
    const fromDate = input.fromDate ?? selectedRange.fromDate;
    const toDate = input.toDate ?? selectedRange.toDate;

    if (!isCalendarDate(fromDate) || !isCalendarDate(toDate)) {
      return { error: "No pude interpretar el rango. Usa fechas válidas en formato YYYY-MM-DD." };
    }
    if (fromDate > toDate) {
      return { error: "La fecha inicial debe ser anterior o igual a la fecha final." };
    }
    if (fromDate < bounds.minDate || toDate > bounds.maxDate) {
      return { error: `El rango debe estar dentro de los datos disponibles: ${bounds.minDate} a ${bounds.maxDate} (America/Bogota).` };
    }

    const { fromMs, toMs } = parseBogotaDateRange(fromDate, toDate);
    return {
      fromDate,
      toDate,
      fromMs,
      toMs,
      points: filterByRange(points, fromMs, toMs),
    };
  }

  function emptyRangeMessage(range: ResolvedRange): ToolError | null {
    return range.points.length === 0
      ? { error: `No hay observaciones entre ${range.fromDate} y ${range.toDate} (America/Bogota).` }
      : null;
  }

  return {
    getOverview(input: DateRangeInput = {}) {
      const range = resolveRange(input);
      if ("error" in range) return range;
      const noData = emptyRangeMessage(range);
      if (noData) return noData;

      const kpis = computeKpis(range.points);
      return {
        range: { fromDate: range.fromDate, toDate: range.toDate, timeZone: "America/Bogota" },
        average: kpis.avg,
        median: kpis.median,
        min: kpis.min,
        max: kpis.max,
        lastValue: kpis.last,
        lastValueAt: formatDateTimeBogota(Date.parse(kpis.lastTimestamp)),
        observationCount: kpis.count,
      };
    },

    getDailySummary(input: DateRangeInput = {}) {
      const range = resolveRange(input);
      if ("error" in range) return range;
      const noData = emptyRangeMessage(range);
      if (noData) return noData;

      return {
        range: { fromDate: range.fromDate, toDate: range.toDate, timeZone: "America/Bogota" },
        days: aggregateDailyAverage(range.points).map((day) => ({
          date: day.day,
          average: day.avg,
          min: day.min,
          max: day.max,
          observationCount: day.count,
        })),
      };
    },

    getTrend(input: TrendInput = {}) {
      const range = resolveRange(input);
      if ("error" in range) return range;
      const noData = emptyRangeMessage(range);
      if (noData) return noData;

      const granularity: Granularity = input.granularity ?? pickGranularity(range.fromMs, range.toMs);
      const aggregated = aggregateByGranularity(range.points, granularity);
      const first = aggregated[0];
      const last = aggregated[aggregated.length - 1];
      const absoluteChange = last.avg - first.avg;
      const percentageChange = first.avg === 0 ? null : (absoluteChange / first.avg) * 100;
      const maxReturnedBuckets = 200;
      const stride = Math.max(1, Math.ceil(aggregated.length / maxReturnedBuckets));

      return {
        range: { fromDate: range.fromDate, toDate: range.toDate, timeZone: "America/Bogota" },
        granularity,
        bucketCount: aggregated.length,
        firstBucket: { at: first.bucketLabel, average: first.avg },
        lastBucket: { at: last.bucketLabel, average: last.avg },
        absoluteChange,
        percentageChange,
        direction: absoluteChange > 0 ? "aumento" : absoluteChange < 0 ? "disminución" : "sin cambio",
        minBucketAverage: Math.min(...aggregated.map((bucket) => bucket.avg)),
        maxBucketAverage: Math.max(...aggregated.map((bucket) => bucket.avg)),
        buckets: aggregated.filter((_, index) => index % stride === 0 || index === aggregated.length - 1).map((bucket) => ({
          at: bucket.bucketLabel,
          average: bucket.avg,
          min: bucket.min,
          max: bucket.max,
          observationCount: bucket.count,
        })),
        note: aggregated.length > maxReturnedBuckets ? `Se muestran ${Math.ceil(aggregated.length / stride)} buckets representativos de ${aggregated.length}; los extremos y variaciones usan todos los buckets.` : undefined,
      };
    },

    getDataQuality(input: DateRangeInput = {}) {
      const range = resolveRange(input);
      if ("error" in range) return range;

      const quality = computeDataQuality(points, stats);
      const rangeGaps = detectObservationGaps(range.points, { minGapSeconds: 60 });
      return {
        dataPeriod: { fromDate: bounds.minDate, toDate: bounds.maxDate, timeZone: "America/Bogota" },
        selectedRange: { fromDate: range.fromDate, toDate: range.toDate },
        csvRowsRead: stats.totalRows + stats.invalidRows + stats.duplicateTimestamps,
        validObservations: quality.totalRows,
        invalidRows: quality.invalidRows,
        duplicateTimestamps: quality.duplicateTimestamps,
        negativeValues: quality.negativeValues,
        gapsInSelectedRange: rangeGaps.length,
        gapsInDataset: quality.gapCount,
        gapDefinition: "Diferencia mayor a 60 segundos entre dos observaciones consecutivas; no implica una causa del servicio.",
      };
    },

    getGaps(input: GapsInput = {}) {
      const range = resolveRange(input);
      if ("error" in range) return range;
      const gaps = detectObservationGaps(range.points, { minGapSeconds: 60 });
      const limit = input.limit ?? 10;
      const longest = gaps
        .slice()
        .sort((a, b) => b.durationSeconds - a.durationSeconds)
        .slice(0, limit)
        .map((gap) => ({
          start: formatDateTimeBogota(Date.parse(gap.startTimestamp)),
          end: formatDateTimeBogota(Date.parse(gap.endTimestamp)),
          durationSeconds: gap.durationSeconds,
          durationMinutes: gap.durationSeconds / 60,
        }));

      return {
        range: { fromDate: range.fromDate, toDate: range.toDate, timeZone: "America/Bogota" },
        gapCount: gaps.length,
        longest,
        definition: "Intervalos entre observaciones consecutivas separadas por más de 60 segundos. No se infiere su causa.",
      };
    },
  };
}
