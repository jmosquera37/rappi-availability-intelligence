import { describe, expect, it } from "vitest";
import type { AvailabilityPoint } from "@/lib/data/types";
import { aggregateByGranularity, aggregateDailyAverage } from "@/lib/analytics/aggregate";

function p(ts: string, value: number): AvailabilityPoint {
  return { timestamp: ts, tsMs: Date.parse(ts), value };
}

describe("aggregateByGranularity", () => {
  it("aggregates into 5-minute buckets in America/Bogota", () => {
    const points = [
      p("2026-02-01T06:11:20-05:00", 10),
      p("2026-02-01T06:11:30-05:00", 20),
      p("2026-02-01T06:16:10-05:00", 40),
    ];
    const agg = aggregateByGranularity(points, "5min");
    expect(agg).toHaveLength(2);
    expect(agg[0].bucketLabel).toBe("2026-02-01 06:10:00");
    expect(agg[0].count).toBe(2);
    expect(agg[0].min).toBe(10);
    expect(agg[0].max).toBe(20);
    expect(agg[0].avg).toBe(15);
    expect(agg[0].last).toBe(20);
    expect(agg[1].bucketLabel).toBe("2026-02-01 06:15:00");
  });

  it("aggregates daily averages by Bogota day", () => {
    const points = [
      p("2026-02-01T06:11:20-05:00", 10),
      p("2026-02-01T23:59:50-05:00", 30),
      p("2026-02-02T06:11:20-05:00", 20),
    ];
    const daily = aggregateDailyAverage(points);
    expect(daily).toHaveLength(2);
    expect(daily[0]).toMatchObject({ day: "2026-02-01", avg: 20, min: 10, max: 30, count: 2 });
    expect(daily[1]).toMatchObject({ day: "2026-02-02", avg: 20, count: 1 });
  });
});
