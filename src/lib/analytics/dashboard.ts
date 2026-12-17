import { aggregateByGranularity, aggregateDailyAverage } from "@/lib/analytics/aggregate";
import { detectObservationGaps } from "@/lib/analytics/gaps";
import { computeDataQuality, computeKpis } from "@/lib/analytics/kpis";
import { filterByRange } from "@/lib/analytics/time-series";
import { formatDateBogota, formatDateTimeBogota, floorToMinutesBogota } from "@/lib/format/date";
import type { AvailabilityPoint, Granularity } from "@/lib/data/types";
import { METRIC_DISCLAIMER, GAPS_DISCLAIMER, METRIC_LABEL, METRIC_NAME, TIME_ZONE } from "@/lib/constants";

export type DashboardKpis = {
  lastValue: number;
  lastValueTimestamp: string;
  lastValueTimestampLabel: string;
  avg: number;
  max: number;
  min: number;
  count: number;
  firstTimestamp: string;
  lastTimestamp: string;
  fromLabel: string;
  toLabel: string;
};

export type TemporalPoint = {
  bucketStartMs: number;
  label: string;
  avg: number | null;
  min: number | null;
  max: number | null;
  count: number;
};

export type DailyPoint = {
  day: string; // YYYY-MM-DD Bogota
  label: string;
  avg: number;
  min: number;
  max: number;
  count: number;
  isPartial: boolean;
  note: string | null;
};

export type GapItem = {
  startTimestamp: string;
  endTimestamp: string;
  startLabel: string;
  endLabel: string;
  durationSeconds: number;
  durationMinutes: number;
};

export type DashboardMeta = {
  metricName: string;
  metricLabel: string;
  timeZone: string;
  metricDisclaimer: string;
  gapsDisclaimer: string;
  datasetFirstTimestamp: string;
  datasetLastTimestamp: string;
  datasetFirstLabel: string;
  datasetLastLabel: string;
  datasetMinDate: string; // YYYY-MM-DD Bogota
  datasetMaxDate: string; // YYYY-MM-DD Bogota
  totalObservations: number;
  totalGaps: number;
  invalidRows: number;
  duplicateTimestamps: number;
  negativeValues: number;
};

export type DashboardResponse = {
  meta: DashboardMeta;
  range: {
    fromDate: string; // YYYY-MM-DD
    toDate: string;   // YYYY-MM-DD
    fromTimestamp: string;
    toTimestamp: string;
    granularity: Granularity;
    observationCount: number;
    gapCount: number;
  };
  kpis: DashboardKpis | null;
  temporalSeries: TemporalPoint[];
  dailySeries: DailyPoint[];
  gaps: GapItem[];
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function parseBogotaDateRange(fromDate: string, toDate: string): { fromMs: number; toMs: number } {
  // Interpret YYYY-MM-DD as America/Bogota calendar days.
  const fromMs = Date.parse(`${fromDate}T00:00:00-05:00`);
  const toMs = Date.parse(`${toDate}T23:59:59.999-05:00`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) {
    throw new Error("Rango de fechas inválido");
  }
  if (fromMs > toMs) {
    throw new Error("La fecha inicial debe ser menor o igual a la fecha final");
  }
  return { fromMs, toMs };
}

export function getDatasetDateBounds(points: AvailabilityPoint[]): { minDate: string; maxDate: string } {
  if (points.length === 0) throw new Error("Dataset vacío");
  return {
    minDate: formatDateBogota(points[0].tsMs),
    maxDate: formatDateBogota(points[points.length - 1].tsMs),
  };
}

export function pickGranularity(fromMs: number, toMs: number): Granularity {
  const spanHours = (toMs - fromMs) / (1000 * 60 * 60);
  if (spanHours <= 48) return "5min";
  if (spanHours <= 24 * 7) return "15min";
  return "1h";
}

function buildTemporalSeries(
  points: AvailabilityPoint[],
  granularity: Granularity,
  fromMs: number,
  toMs: number,
): TemporalPoint[] {
  if (points.length === 0) return [];
  const aggregated = aggregateByGranularity(points, granularity);
  const byBucket = new Map<number, (typeof aggregated)[number]>();
  for (const b of aggregated) byBucket.set(b.bucketStartMs, b);

  // Build continuous bucket slots so missing intervals render as gaps (nulls).
  const stepMs = granularityStepMs(granularity);
  // Align start to granularity in Bogota.
  const start = getAlignedStart(fromMs, granularity);
  const end = toMs;
  const slots: TemporalPoint[] = [];
  // Cap slots as a safety guard (should be small given our granularity choices).
  const maxSlots = 4000;
  let countSlots = 0;
  for (let t = start; t <= end && countSlots < maxSlots; t += stepMs) {
    const b = byBucket.get(t);
    if (b) {
      slots.push({
        bucketStartMs: b.bucketStartMs,
        label: b.bucketLabel,
        avg: b.avg,
        min: b.min,
        max: b.max,
        count: b.count,
      });
    } else {
      // Only include null slot if it's within/near the observed range to avoid long leading/trailing empties.
      // We still include them because they represent intervals without observations inside the selected range.
      slots.push({
        bucketStartMs: t,
        label: bucketLabelForMs(t, granularity),
        avg: null,
        min: null,
        max: null,
        count: 0,
      });
    }
    countSlots++;
    // Guard for DST/irregularities (not expected here) by ensuring progress.
    if (stepMs <= 0) break;
  }
  // Trim leading/trailing empty slots outside the actual observed window of the filtered points.
  return trimEmptyEdges(slots, points[0].tsMs, points[points.length - 1].tsMs);
}

function granularityStepMs(granularity: Granularity): number {
  switch (granularity) {
    case "1min": return 60_000;
    case "5min": return 5 * 60_000;
    case "15min": return 15 * 60_000;
    case "1h": return 60 * 60_000;
    case "1d": return 24 * 60 * 60_000;
  }
}

function getAlignedStart(fromMs: number, granularity: Granularity): number {
  switch (granularity) {
    case "1min": return floorToMinutesBogota(fromMs, 1);
    case "5min": return floorToMinutesBogota(fromMs, 5);
    case "15min": return floorToMinutesBogota(fromMs, 15);
    case "1h": return floorToMinutesBogota(fromMs, 60);
    case "1d": {
      const d = formatDateBogota(fromMs);
      return Date.parse(`${d}T00:00:00-05:00`);
    }
  }
}

function bucketLabelForMs(tsMs: number, granularity: Granularity): string {
  if (granularity === "1d") return formatDateBogota(tsMs);
  return formatDateTimeBogota(tsMs);
}

function trimEmptyEdges(slots: TemporalPoint[], firstObsMs: number, lastObsMs: number): TemporalPoint[] {
  let start = 0;
  let end = slots.length - 1;
  while (start < slots.length && slots[start].count === 0 && slots[start].bucketStartMs < firstObsMs - 24 * 3600_000) start++;
  while (end >= start && slots[end].count === 0 && slots[end].bucketStartMs > lastObsMs + 24 * 3600_000) end--;
  // Simpler: keep from first slot whose bucket is <= firstObs bucket vicinity to last obs vicinity
  // but the above is conservative. Better trim to observed window.
  start = 0;
  end = slots.length - 1;
  while (start < slots.length && slots[start].count === 0 && slots[start].bucketStartMs + 1 < firstObsMs) start++;
  while (end >= start && slots[end].count === 0 && slots[end].bucketStartMs > lastObsMs) end--;
  return slots.slice(start, end + 1);
}

function buildDailySeries(
  points: AvailabilityPoint[],
  datasetMinDate: string,
  datasetMaxDate: string,
  selectedFromDate: string,
  selectedToDate: string,
): DailyPoint[] {
  const daily = aggregateDailyAverage(points);
  // Determine partial/edge days factually using observation span within the day.
  const byDay = new Map<string, { firstMs: number; lastMs: number }>();
  for (const p of points) {
    const day = formatDateBogota(p.tsMs);
    const entry = byDay.get(day);
    if (!entry) byDay.set(day, { firstMs: p.tsMs, lastMs: p.tsMs });
    else {
      if (p.tsMs < entry.firstMs) entry.firstMs = p.tsMs;
      if (p.tsMs > entry.lastMs) entry.lastMs = p.tsMs;
    }
  }

  return daily.map((d) => {
    const span = byDay.get(d.day);
    const spanHours = span ? (span.lastMs - span.firstMs) / 3_600_000 : 0;
    const isDatasetBoundary = d.day === datasetMinDate || d.day === datasetMaxDate;
    const isSelectionBoundary = d.day === selectedFromDate || d.day === selectedToDate;
    // Mark as partial when it's a dataset boundary day with limited observed span,
    // or when the selected range cuts through the day (boundary of selection) and span is limited.
    const limitedSpan = spanHours < 18; // full observed days in this dataset span ~18h due nightly gap pattern
    const isPartial = (isDatasetBoundary && limitedSpan) || (isSelectionBoundary && limitedSpan);
    let note: string | null = null;
    if (span && (isDatasetBoundary || isSelectionBoundary) && limitedSpan) {
      note = `Día parcial en el rango observado: ${formatDateTimeBogota(span.firstMs)} a ${formatDateTimeBogota(span.lastMs)} (America/Bogota).`;
    } else if (span && isSelectionBoundary) {
      note = `Límite del rango seleccionado: observaciones de ${formatDateTimeBogota(span.firstMs)} a ${formatDateTimeBogota(span.lastMs)} (America/Bogota).`;
    }
    return {
      day: d.day,
      label: d.day,
      avg: d.avg,
      min: d.min,
      max: d.max,
      count: d.count,
      isPartial,
      note,
    };
  });
}

export function buildDashboardResponse(
  allPoints: AvailabilityPoint[],
  fromDate: string,
  toDate: string,
  metaStats: { duplicateTimestamps: number; invalidRows: number; negativeValues: number },
): DashboardResponse {
  if (allPoints.length === 0) throw new Error("Dataset vacío");

  const bounds = getDatasetDateBounds(allPoints);
  const safeFrom = fromDate < bounds.minDate ? bounds.minDate : fromDate;
  const safeTo = toDate > bounds.maxDate ? bounds.maxDate : toDate;
  const { fromMs, toMs } = parseBogotaDateRange(safeFrom, safeTo);

  // Clamp range to dataset actual extents
  const dsFrom = allPoints[0].tsMs;
  const dsTo = allPoints[allPoints.length - 1].tsMs;
  const effectiveFrom = clamp(fromMs, dsFrom, dsTo);
  const effectiveTo = clamp(toMs, dsFrom, dsTo);

  const points = filterByRange(allPoints, effectiveFrom, effectiveTo);
  const granularity = pickGranularity(effectiveFrom, effectiveTo);

  const quality = computeDataQuality(allPoints, metaStats); // full dataset quality
  const gapsInRange = detectObservationGaps(points, { minGapSeconds: 60 });
  const gapItems: GapItem[] = gapsInRange.map((g) => ({
    ...g,
    startLabel: formatDateTimeBogota(Date.parse(g.startTimestamp)),
    endLabel: formatDateTimeBogota(Date.parse(g.endTimestamp)),
    durationMinutes: Math.round(g.durationSeconds / 60),
  }));

  const kpis: DashboardKpis | null = points.length === 0 ? null : (() => {
    const k = computeKpis(points);
    return {
      lastValue: k.last,
      lastValueTimestamp: k.lastTimestamp,
      lastValueTimestampLabel: formatDateTimeBogota(Date.parse(k.lastTimestamp)),
      avg: k.avg,
      max: k.max,
      min: k.min,
      count: k.count,
      firstTimestamp: k.firstTimestamp,
      lastTimestamp: k.lastTimestamp,
      fromLabel: formatDateTimeBogota(Date.parse(k.firstTimestamp)),
      toLabel: formatDateTimeBogota(Date.parse(k.lastTimestamp)),
    };
  })();

  const fromTimestamp = points[0]?.timestamp ?? "";
  const toTimestamp = points[points.length - 1]?.timestamp ?? "";

  return {
    meta: {
      metricName: METRIC_NAME,
      metricLabel: METRIC_LABEL,
      timeZone: TIME_ZONE,
      metricDisclaimer: METRIC_DISCLAIMER,
      gapsDisclaimer: GAPS_DISCLAIMER,
      datasetFirstTimestamp: allPoints[0].timestamp,
      datasetLastTimestamp: allPoints[allPoints.length - 1].timestamp,
      datasetFirstLabel: formatDateTimeBogota(allPoints[0].tsMs),
      datasetLastLabel: formatDateTimeBogota(allPoints[allPoints.length - 1].tsMs),
      datasetMinDate: bounds.minDate,
      datasetMaxDate: bounds.maxDate,
      totalObservations: quality.totalRows,
      totalGaps: quality.gapCount,
      invalidRows: quality.invalidRows,
      duplicateTimestamps: quality.duplicateTimestamps,
      negativeValues: quality.negativeValues,
    },
    range: {
      fromDate: safeFrom < bounds.minDate ? bounds.minDate : safeFrom,
      toDate: safeTo > bounds.maxDate ? bounds.maxDate : safeTo,
      fromTimestamp,
      toTimestamp,
      granularity,
      observationCount: points.length,
      gapCount: gapsInRange.length,
    },
    kpis,
    temporalSeries: buildTemporalSeries(points, granularity, effectiveFrom, effectiveTo),
    dailySeries: buildDailySeries(points, bounds.minDate, bounds.maxDate, safeFrom, safeTo),
    gaps: gapItems,
  };
}
