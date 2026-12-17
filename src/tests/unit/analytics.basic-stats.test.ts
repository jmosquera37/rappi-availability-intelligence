import { describe, expect, it } from "vitest";
import type { AvailabilityPoint } from "@/lib/data/types";
import { averageValue, firstPoint, lastPoint, maxValue, medianValue, minValue } from "@/lib/analytics/basic-stats";

const points: AvailabilityPoint[] = [
  { timestamp: "2026-02-01T06:11:20-05:00", tsMs: Date.parse("2026-02-01T06:11:20-05:00"), value: 10 },
  { timestamp: "2026-02-01T06:11:30-05:00", tsMs: Date.parse("2026-02-01T06:11:30-05:00"), value: 20 },
  { timestamp: "2026-02-01T06:11:40-05:00", tsMs: Date.parse("2026-02-01T06:11:40-05:00"), value: 30 },
  { timestamp: "2026-02-01T06:11:50-05:00", tsMs: Date.parse("2026-02-01T06:11:50-05:00"), value: 40 },
];

describe("basic-stats", () => {
  it("computes min/max/avg", () => {
    expect(minValue(points)).toBe(10);
    expect(maxValue(points)).toBe(40);
    expect(averageValue(points)).toBe(25);
  });

  it("computes median for even and odd counts", () => {
    expect(medianValue(points)).toBe(25);
    expect(medianValue(points.slice(0, 3))).toBe(20);
  });

  it("returns first and last point", () => {
    expect(firstPoint(points).value).toBe(10);
    expect(lastPoint(points).value).toBe(40);
  });

  it("throws on empty input", () => {
    expect(() => minValue([])).toThrow();
    expect(() => medianValue([])).toThrow();
  });
});
