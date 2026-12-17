export type AvailabilityPoint = {
  /** Original timestamp string from CSV (ISO 8601 with offset). */
  timestamp: string;
  /** Epoch milliseconds (UTC instant). */
  tsMs: number;
  /** Observed metric value as provided by the dataset. */
  value: number;
};

export type AvailabilityDataset = {
  points: AvailabilityPoint[];
  sourceFile: string;
};

export type Granularity = "1min" | "5min" | "15min" | "1h" | "1d";

export type TimeRange = {
  fromMs: number; // inclusive
  toMs: number; // inclusive
};

export type AggregatedPoint = {
  bucketStartMs: number;
  bucketLabel: string; // formatted in America/Bogota
  count: number;
  min: number;
  max: number;
  avg: number;
  last: number;
};

export type KpiSummary = {
  from: string;
  to: string;
  count: number;
  min: number;
  max: number;
  avg: number;
  median: number;
  last: number;
  lastTimestamp: string;
  firstTimestamp: string;
};

export type GapInterval = {
  startTimestamp: string;
  endTimestamp: string;
  durationSeconds: number;
};

export type DataQualitySummary = {
  totalRows: number;
  firstTimestamp: string;
  lastTimestamp: string;
  minValue: number;
  maxValue: number;
  avgValue: number;
  medianValue: number;
  gapCount: number;
  gaps: GapInterval[];
  duplicateTimestamps: number;
  invalidRows: number;
  negativeValues: number;
};
