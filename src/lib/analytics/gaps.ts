import type { AvailabilityPoint, GapInterval } from "@/lib/data/types";
import { formatDateTimeBogota } from "@/lib/format/date";

export type GapDetectionOptions = {
  /** Minimum gap duration in seconds to report. Defaults to 60s. */
  minGapSeconds?: number;
};

/**
 * Detects intervals without observations based on timestamp deltas.
 * IMPORTANT: gaps are reported as observation absences only; no service-cause is inferred.
 */
export function detectObservationGaps(points: AvailabilityPoint[], options: GapDetectionOptions = {}): GapInterval[] {
  const minGapSeconds = options.minGapSeconds ?? 60;
  if (points.length < 2) return [];
  const gaps: GapInterval[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const deltaSeconds = (curr.tsMs - prev.tsMs) / 1000;
    if (deltaSeconds > minGapSeconds) {
      gaps.push({
        startTimestamp: prev.timestamp,
        endTimestamp: curr.timestamp,
        durationSeconds: deltaSeconds,
      });
    }
  }
  return gaps;
}

export function formatGapForDisplay(gap: GapInterval): string {
  const start = Date.parse(gap.startTimestamp);
  const end = Date.parse(gap.endTimestamp);
  const minutes = Math.round(gap.durationSeconds / 60);
  return `${formatDateTimeBogota(start)} → ${formatDateTimeBogota(end)} (${minutes} min sin observaciones)`;
}
