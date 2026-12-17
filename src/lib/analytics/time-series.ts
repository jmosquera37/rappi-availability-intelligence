import type { AvailabilityPoint } from "@/lib/data/types";

export function filterByRange(points: AvailabilityPoint[], fromMs: number, toMs: number): AvailabilityPoint[] {
  if (fromMs > toMs) throw new Error("fromMs must be <= toMs");
  // points are sorted by tsMs
  // binary search for start
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].tsMs < fromMs) lo = mid + 1;
    else hi = mid;
  }
  const start = lo;
  let lo2 = start;
  let hi2 = points.length;
  while (lo2 < hi2) {
    const mid = (lo2 + hi2) >> 1;
    if (points[mid].tsMs <= toMs) lo2 = mid + 1;
    else hi2 = mid;
  }
  return points.slice(start, lo2);
}

export function sortByTimestamp(points: AvailabilityPoint[]): AvailabilityPoint[] {
  return points.slice().sort((a, b) => a.tsMs - b.tsMs);
}
