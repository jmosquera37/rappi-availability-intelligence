import { z } from "zod";
import { UTC_OFFSET } from "@/lib/constants";

// CSV row as read (strings).
export const rawAvailabilityRowSchema = z.object({
  timestamp: z
    .string()
    .trim()
    .min(1)
    // Expected format: 2026-02-01T06:11:20-05:00 (ISO-8601 with offset)
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-05:00$/, "timestamp must be ISO-8601 with -05:00 offset"),
  value: z.string().trim().min(1).regex(/^-?\d+$/, "value must be an integer string"),
});

export type RawAvailabilityRow = z.infer<typeof rawAvailabilityRowSchema>;

// Parsed/validated row.
export const availabilityPointSchema = z.object({
  timestamp: z.string().regex(/-05:00$/),
  tsMs: z.number().int().finite(),
  value: z.number().int().finite().nonnegative(),
});

export type ParsedAvailabilityPoint = z.infer<typeof availabilityPointSchema>;

export function parseAvailabilityRow(row: RawAvailabilityRow): ParsedAvailabilityPoint {
  const parsed = rawAvailabilityRowSchema.parse(row);
  if (!parsed.timestamp.endsWith(UTC_OFFSET)) {
    throw new Error(`Timestamp offset must be ${UTC_OFFSET}`);
  }
  const tsMs = Date.parse(parsed.timestamp);
  if (!Number.isFinite(tsMs)) {
    throw new Error(`Invalid timestamp: ${parsed.timestamp}`);
  }
  const value = Number(parsed.value);
  if (!Number.isInteger(value) || !Number.isFinite(value)) {
    throw new Error(`Invalid value: ${parsed.value}`);
  }
  if (value < 0) {
    throw new Error(`Negative value: ${parsed.value}`);
  }
  return availabilityPointSchema.parse({
    timestamp: parsed.timestamp,
    tsMs,
    value,
  });
}
