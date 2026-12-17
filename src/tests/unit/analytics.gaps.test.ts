import { describe, expect, it } from "vitest";
import type { AvailabilityPoint } from "@/lib/data/types";
import { detectObservationGaps } from "@/lib/analytics/gaps";

function p(ts: string, value = 1): AvailabilityPoint {
  return { timestamp: ts, tsMs: Date.parse(ts), value };
}

describe("detectObservationGaps", () => {
  it("detects no gaps when sampling is regular", () => {
    const points = [
      p("2026-02-01T06:11:20-05:00"),
      p("2026-02-01T06:11:30-05:00"),
      p("2026-02-01T06:11:40-05:00"),
    ];
    expect(detectObservationGaps(points, { minGapSeconds: 60 })).toEqual([]);
  });

  it("detects gaps larger than threshold as observation absences", () => {
    const points = [
      p("2026-02-02T00:06:20-05:00"),
      p("2026-02-02T06:11:20-05:00"), // ~6h5m gap
      p("2026-02-02T06:11:30-05:00"),
    ];
    const gaps = detectObservationGaps(points, { minGapSeconds: 60 });
    expect(gaps).toHaveLength(1);
    expect(gaps[0].durationSeconds).toBe(21900);
    expect(gaps[0].startTimestamp).toBe("2026-02-02T00:06:20-05:00");
    expect(gaps[0].endTimestamp).toBe("2026-02-02T06:11:20-05:00");
  });

  it("ignores gaps at or below threshold", () => {
    const points = [p("2026-02-01T00:00:00-05:00"), p("2026-02-01T00:01:00-05:00")];
    expect(detectObservationGaps(points, { minGapSeconds: 60 })).toHaveLength(0);
  });
});
