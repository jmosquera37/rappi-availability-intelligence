import type { AvailabilityPoint } from "@/lib/data/types";

export function minValue(points: AvailabilityPoint[]): number {
  if (points.length === 0) throw new Error("No data points");
  let m = points[0].value;
  for (const p of points) if (p.value < m) m = p.value;
  return m;
}

export function maxValue(points: AvailabilityPoint[]): number {
  if (points.length === 0) throw new Error("No data points");
  let m = points[0].value;
  for (const p of points) if (p.value > m) m = p.value;
  return m;
}

export function sumValues(points: AvailabilityPoint[]): number {
  let s = 0;
  for (const p of points) s += p.value;
  return s;
}

export function averageValue(points: AvailabilityPoint[]): number {
  if (points.length === 0) throw new Error("No data points");
  return sumValues(points) / points.length;
}

export function medianValue(points: AvailabilityPoint[]): number {
  if (points.length === 0) throw new Error("No data points");
  const sorted = points.map((p) => p.value).slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function lastPoint(points: AvailabilityPoint[]): AvailabilityPoint {
  if (points.length === 0) throw new Error("No data points");
  return points[points.length - 1];
}

export function firstPoint(points: AvailabilityPoint[]): AvailabilityPoint {
  if (points.length === 0) throw new Error("No data points");
  return points[0];
}
