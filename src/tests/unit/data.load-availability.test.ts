import { describe, expect, it } from "vitest";
import path from "node:path";
import { loadAvailabilityDataset } from "@/lib/data/load-availability";
import { computeDataQuality, computeKpis } from "@/lib/analytics/kpis";
import { detectObservationGaps } from "@/lib/analytics/gaps";
import { aggregateDailyAverage } from "@/lib/analytics/aggregate";

const csvPath = path.resolve(process.cwd(), "data/availability_clean.csv");

describe("loadAvailabilityDataset (real CSV)", () => {
  it("loads and validates the full dataset with expected shape", () => {
    const { dataset, stats } = loadAvailabilityDataset({ forceReload: true, filePath: csvPath });
    expect(stats.totalRows).toBe(67141);
    expect(stats.invalidRows).toBe(0);
    expect(stats.duplicateTimestamps).toBe(0);
    expect(stats.negativeValues).toBe(0);
    expect(dataset.points.length).toBe(67141);
    expect(dataset.points[0].timestamp).toBe("2026-02-01T06:11:20-05:00");
    expect(dataset.points[dataset.points.length - 1].timestamp).toBe("2026-02-11T15:00:00-05:00");
  });

  it("computes reference metrics that match the CSV (ground truth)", () => {
    const { dataset, stats } = loadAvailabilityDataset({ forceReload: true, filePath: csvPath });
    const quality = computeDataQuality(dataset.points, stats);
    expect(quality.totalRows).toBe(67141);
    expect(quality.minValue).toBe(0);
    expect(quality.maxValue).toBe(6198472);
    expect(quality.avgValue).toBeCloseTo(3208766.743733337, 4);
    expect(quality.medianValue).toBe(3542039);
    expect(quality.duplicateTimestamps).toBe(0);
    expect(quality.invalidRows).toBe(0);
    expect(quality.negativeValues).toBe(0);

    const kpis = computeKpis(dataset.points);
    expect(kpis.count).toBe(67141);
    expect(kpis.last).toBe(5630566);
    expect(kpis.firstTimestamp).toBe("2026-02-01T06:11:20-05:00");
    expect(kpis.lastTimestamp).toBe("2026-02-11T15:00:00-05:00");
  });

  it("detects the known observation gaps (> 60s)", () => {
    const { dataset } = loadAvailabilityDataset({ forceReload: true, filePath: csvPath });
    const gaps = detectObservationGaps(dataset.points, { minGapSeconds: 60 });
    expect(gaps.length).toBe(17);
    // known main nightly gap pattern
    expect(gaps[0]).toMatchObject({
      startTimestamp: "2026-02-02T00:06:20-05:00",
      endTimestamp: "2026-02-02T06:11:20-05:00",
      durationSeconds: 21900,
    });
  });

  it("aggregates daily coverage counts by Bogota day", () => {
    const { dataset } = loadAvailabilityDataset({ forceReload: true, filePath: csvPath });
    const daily = aggregateDailyAverage(dataset.points);
    const byDay = Object.fromEntries(daily.map((d) => [d.day, d.count]));
    expect(Object.keys(byDay).length).toBe(11);
    expect(byDay["2026-02-01"]).toBe(6412);
    expect(byDay["2026-02-02"]).toBe(6399);
    expect(byDay["2026-02-03"]).toBe(6413);
    expect(byDay["2026-02-04"]).toBe(6451);
    expect(byDay["2026-02-05"]).toBe(6413);
    expect(byDay["2026-02-06"]).toBe(6429);
    expect(byDay["2026-02-07"]).toBe(6450);
    expect(byDay["2026-02-08"]).toBe(6093);
    expect(byDay["2026-02-09"]).toBe(6432);
    expect(byDay["2026-02-10"]).toBe(6436);
    expect(byDay["2026-02-11"]).toBe(3213);
  });
});
