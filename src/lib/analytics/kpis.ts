import type { AvailabilityPoint, DataQualitySummary, KpiSummary } from "@/lib/data/types";
import { averageValue, firstPoint, lastPoint, maxValue, medianValue, minValue } from "@/lib/analytics/basic-stats";
import { detectObservationGaps } from "@/lib/analytics/gaps";
import { formatDateTimeBogota } from "@/lib/format/date";

export function computeKpis(points: AvailabilityPoint[]): KpiSummary {
  if (points.length === 0) throw new Error("No data points for KPI computation");
  const first = firstPoint(points);
  const last = lastPoint(points);
  return {
    from: first.timestamp,
    to: last.timestamp,
    firstTimestamp: first.timestamp,
    lastTimestamp: last.timestamp,
    count: points.length,
    min: minValue(points),
    max: maxValue(points),
    avg: averageValue(points),
    median: medianValue(points),
    last: last.value,
  };
}

export function computeDataQuality(
  points: AvailabilityPoint[],
  meta?: { duplicateTimestamps?: number; invalidRows?: number; negativeValues?: number },
): DataQualitySummary {
  if (points.length === 0) throw new Error("No data points for quality computation");
  const gaps = detectObservationGaps(points, { minGapSeconds: 60 });
  return {
    totalRows: points.length,
    firstTimestamp: points[0].timestamp,
    lastTimestamp: points[points.length - 1].timestamp,
    minValue: minValue(points),
    maxValue: maxValue(points),
    avgValue: averageValue(points),
    medianValue: medianValue(points),
    gapCount: gaps.length,
    gaps,
    duplicateTimestamps: meta?.duplicateTimestamps ?? 0,
    invalidRows: meta?.invalidRows ?? 0,
    negativeValues: meta?.negativeValues ?? 0,
  };
}

export function formatKpiForDisplay(kpi: KpiSummary) {
  return {
    ...kpi,
    fromLabel: formatDateTimeBogota(Date.parse(kpi.from)),
    toLabel: formatDateTimeBogota(Date.parse(kpi.to)),
    lastTimestampLabel: formatDateTimeBogota(Date.parse(kpi.lastTimestamp)),
  };
}
