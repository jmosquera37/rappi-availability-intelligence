import type { AggregatedPoint, AvailabilityPoint, Granularity } from "@/lib/data/types";
import { formatDateBogota, formatDateTimeBogota, floorToDayBogota, floorToHourBogota, floorToMinutesBogota } from "@/lib/format/date";

export function getBucketStartMs(tsMs: number, granularity: Granularity): number {
  switch (granularity) {
    case "1min":
      return floorToMinutesBogota(tsMs, 1);
    case "5min":
      return floorToMinutesBogota(tsMs, 5);
    case "15min":
      return floorToMinutesBogota(tsMs, 15);
    case "1h":
      return floorToHourBogota(tsMs);
    case "1d":
      return floorToDayBogota(tsMs);
    default: {
      const _exhaustive: never = granularity;
      return _exhaustive;
    }
  }
}

export function bucketLabel(bucketStartMs: number, granularity: Granularity): string {
  if (granularity === "1d") return formatDateBogota(bucketStartMs);
  return formatDateTimeBogota(bucketStartMs);
}

type Acc = {
  bucketStartMs: number;
  count: number;
  min: number;
  max: number;
  sum: number;
  last: number;
};

/**
 * Aggregates points into fixed time buckets. Assumes points are sorted by tsMs ascending.
 * Buckets are based on America/Bogota local time (dataset offset).
 */
export function aggregateByGranularity(points: AvailabilityPoint[], granularity: Granularity): AggregatedPoint[] {
  const map = new Map<number, Acc>();

  for (const p of points) {
    const b = getBucketStartMs(p.tsMs, granularity);
    const existing = map.get(b);
    if (!existing) {
      map.set(b, {
        bucketStartMs: b,
        count: 1,
        min: p.value,
        max: p.value,
        sum: p.value,
        last: p.value, // points are sorted; last seen in bucket will overwrite
      });
    } else {
      existing.count += 1;
      if (p.value < existing.min) existing.min = p.value;
      if (p.value > existing.max) existing.max = p.value;
      existing.sum += p.value;
      existing.last = p.value;
    }
  }

  return Array.from(map.values())
    .sort((a, b) => a.bucketStartMs - b.bucketStartMs)
    .map((a) => ({
      bucketStartMs: a.bucketStartMs,
      bucketLabel: bucketLabel(a.bucketStartMs, granularity),
      count: a.count,
      min: a.min,
      max: a.max,
      avg: a.sum / a.count,
      last: a.last,
    }));
}

export type DailyAveragePoint = {
  day: string; // YYYY-MM-DD (America/Bogota)
  bucketStartMs: number;
  avg: number;
  min: number;
  max: number;
  count: number;
};

export function aggregateDailyAverage(points: AvailabilityPoint[]): DailyAveragePoint[] {
  const daily = aggregateByGranularity(points, "1d");
  return daily.map((d) => ({
    day: d.bucketLabel,
    bucketStartMs: d.bucketStartMs,
    avg: d.avg,
    min: d.min,
    max: d.max,
    count: d.count,
  }));
}
