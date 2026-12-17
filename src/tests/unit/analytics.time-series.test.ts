import { describe, expect, it } from "vitest";
import type { AvailabilityPoint } from "@/lib/data/types";
import { filterByRange } from "@/lib/analytics/time-series";

function p(ts: string, value: number): AvailabilityPoint {
  return { timestamp: ts, tsMs: Date.parse(ts), value };
}

describe("filterByRange", () => {
  const points = [
    p("2026-02-01T06:11:20-05:00", 1),
    p("2026-02-01T06:11:30-05:00", 2),
    p("2026-02-01T06:11:40-05:00", 3),
    p("2026-02-01T06:11:50-05:00", 4),
  ];

  it("returns inclusive range", () => {
    const out = filterByRange(points, points[1].tsMs, points[2].tsMs);
    expect(out.map((x) => x.value)).toEqual([2, 3]);
  });

  it("returns empty when range has no points", () => {
    const out = filterByRange(points, Date.parse("2026-02-01T00:00:00-05:00"), Date.parse("2026-02-01T00:00:10-05:00"));
    expect(out).toEqual([]);
  });
});
