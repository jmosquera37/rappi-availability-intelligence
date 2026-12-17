import { describe, expect, it } from "vitest";
import type { AvailabilityPoint } from "@/lib/data/types";
import { createAvailabilityTools } from "@/lib/chat/tools";
import {
  createChatAnalytics,
  dateRangeInputSchema,
  gapsInputSchema,
  trendInputSchema,
} from "@/lib/chat/analytics-tools";

const points: AvailabilityPoint[] = [
  { timestamp: "2026-02-06T00:00:00-05:00", tsMs: Date.parse("2026-02-06T00:00:00-05:00"), value: 10 },
  { timestamp: "2026-02-06T06:00:00-05:00", tsMs: Date.parse("2026-02-06T06:00:00-05:00"), value: 20 },
  { timestamp: "2026-02-07T00:00:00-05:00", tsMs: Date.parse("2026-02-07T00:00:00-05:00"), value: 30 },
  { timestamp: "2026-02-07T06:00:00-05:00", tsMs: Date.parse("2026-02-07T06:00:00-05:00"), value: 40 },
];

const stats = { totalRows: 4, invalidRows: 2, duplicateTimestamps: 1, negativeValues: 1 };
const selectedRange = { fromDate: "2026-02-06", toDate: "2026-02-07" };
const analytics = createChatAnalytics(points, stats, selectedRange);

describe("chat statistical tools", () => {
  it("returns the selected-range overview using the existing KPI calculations", () => {
    expect(analytics.getOverview({})).toMatchObject({
      range: { fromDate: "2026-02-06", toDate: "2026-02-07", timeZone: "America/Bogota" },
      average: 25,
      median: 25,
      min: 10,
      max: 40,
      lastValue: 40,
      observationCount: 4,
    });
  });

  it("returns deterministic per-day average, bounds, and counts", () => {
    expect(analytics.getDailySummary({ fromDate: "2026-02-06", toDate: "2026-02-07" })).toMatchObject({
      days: [
        { date: "2026-02-06", average: 15, min: 10, max: 20, observationCount: 2 },
        { date: "2026-02-07", average: 35, min: 30, max: 40, observationCount: 2 },
      ],
    });
  });

  it("reports changes over grouped time buckets", () => {
    expect(analytics.getTrend({ fromDate: "2026-02-06", toDate: "2026-02-06", granularity: "1h" })).toMatchObject({
      granularity: "1h",
      bucketCount: 2,
      absoluteChange: 10,
      percentageChange: 100,
      direction: "aumento",
      firstBucket: { average: 10 },
      lastBucket: { average: 20 },
    });
  });

  it("returns data-quality counters and gap counts from the dataset", () => {
    expect(analytics.getDataQuality({})).toMatchObject({
      csvRowsRead: 7,
      validObservations: 4,
      invalidRows: 2,
      duplicateTimestamps: 1,
      negativeValues: 1,
      gapsInSelectedRange: 3,
      gapsInDataset: 3,
    });
  });

  it("returns the longest actual observation gaps first", () => {
    expect(analytics.getGaps({ limit: 2 })).toMatchObject({
      gapCount: 3,
      longest: [
        { start: "2026-02-06 06:00:00", end: "2026-02-07 00:00:00", durationSeconds: 64_800, durationMinutes: 1_080 },
        { start: "2026-02-06 00:00:00", end: "2026-02-06 06:00:00", durationSeconds: 21_600 },
      ],
    });
  });

  it("registers the five requested server-side AI tools", () => {
    const tools = createAvailabilityTools(points, stats, selectedRange, () => true);

    expect(Object.keys(tools)).toEqual([
      "getOverview",
      "getDailySummary",
      "getTrend",
      "getDataQuality",
      "getGaps",
    ]);
    expect(Object.values(tools).every((registeredTool) => typeof registeredTool.execute === "function")).toBe(true);
  });

  it("rejects malformed, impossible, and out-of-dataset ranges", () => {
    expect(dateRangeInputSchema.safeParse({ fromDate: "2026-02-30", toDate: "2026-02-30" }).success).toBe(false);
    expect(trendInputSchema.safeParse({ granularity: "1min" }).success).toBe(false);
    expect(gapsInputSchema.safeParse({ limit: 11 }).success).toBe(false);
    expect(analytics.getOverview({ fromDate: "2026-02-05", toDate: "2026-02-06" })).toMatchObject({ error: expect.stringContaining("datos disponibles") });
    expect(analytics.getOverview({ fromDate: "2026-02-07", toDate: "2026-02-06" })).toMatchObject({ error: expect.stringContaining("anterior o igual") });
  });
});
