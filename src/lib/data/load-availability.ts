import fs from "node:fs";
import path from "node:path";
import { DATASET_FILE } from "@/lib/constants";
import { parseAvailabilityRow, rawAvailabilityRowSchema } from "@/lib/data/schema";
import type { AvailabilityDataset, AvailabilityPoint } from "@/lib/data/types";

export type LoadResult = {
  dataset: AvailabilityDataset;
  stats: {
    totalRows: number;
    invalidRows: number;
    duplicateTimestamps: number;
    negativeValues: number;
  };
};

let cached: LoadResult | null = null;

function parseCsvLine(line: string): string[] {
  // Simple CSV parser for this dataset (no quoted commas expected).
  // Handles CRLF and trims the trailing \r.
  return line.replace(/\r$/, "").split(",");
}

function resolveDataPath(): string {
  // Static, scoped path so Next/Turbopack file tracing can include only the dataset.
  return path.join(process.cwd(), "data", "availability_clean.csv");
}

/**
 * Loads and validates the availability CSV from the server filesystem.
 * Cache is in-memory per process/instance (optimization only, not shared/persistent).
 */
export function loadAvailabilityDataset(options?: { forceReload?: boolean; filePath?: string }): LoadResult {
  if (cached && !options?.forceReload && !options?.filePath) return cached;

  const filePath = options?.filePath ?? resolveDataPath();
  // turbopackIgnore: true - path is static/scoped to data/availability_clean.csv; avoid tracing whole project.
  const raw = fs.readFileSync(filePath as fs.PathOrFileDescriptor, "utf8");
  const lines = raw.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    throw new Error(`CSV is empty: ${filePath}`);
  }

  const header = parseCsvLine(lines[0]).map((h) => h.trim());
  const tsIdx = header.indexOf("timestamp");
  const valIdx = header.indexOf("value");
  if (tsIdx === -1 || valIdx === -1) {
    throw new Error("CSV header must include 'timestamp' and 'value' columns");
  }

  const points: AvailabilityPoint[] = [];
  let invalidRows = 0;
  let duplicateTimestamps = 0;
  let negativeValues = 0;
  const seen = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row = { timestamp: cols[tsIdx] ?? "", value: cols[valIdx] ?? "" };
    const rawParsed = rawAvailabilityRowSchema.safeParse(row);
    if (!rawParsed.success) {
      invalidRows++;
      continue;
    }
    try {
      const point = parseAvailabilityRow(rawParsed.data);
      if (seen.has(point.timestamp)) {
        duplicateTimestamps++;
        // keep first occurrence; do not add duplicate
        continue;
      }
      if (point.value < 0) negativeValues++;
      seen.add(point.timestamp);
      points.push(point);
    } catch {
      invalidRows++;
    }
  }

  // Ensure chronological order.
  points.sort((a, b) => a.tsMs - b.tsMs);

  const result: LoadResult = {
    dataset: { points, sourceFile: filePath },
    stats: {
      totalRows: points.length,
      invalidRows,
      duplicateTimestamps,
      negativeValues,
    },
  };

  if (!options?.filePath) {
    cached = result;
  }
  return result;
}

export function clearAvailabilityCache(): void {
  cached = null;
}
