import { TIME_ZONE } from "@/lib/constants";

const dtfDateTime = new Intl.DateTimeFormat("es-CO", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const dtfDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dtfHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  hour12: false,
});

export function formatDateTimeBogota(tsMs: number): string {
  // Returns a stable "YYYY-MM-DD HH:mm:ss" style in America/Bogota.
  const parts = dtfDateTime.formatToParts(new Date(tsMs));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

export function formatDateBogota(tsMs: number): string {
  // en-CA yields YYYY-MM-DD
  return dtfDate.format(new Date(tsMs));
}

export function getHourBogota(tsMs: number): number {
  const h = dtfHour.format(new Date(tsMs));
  return Number(h);
}

/** Returns a bucket start (ms) floored to the given minutes in America/Bogota local time. */
export function floorToMinutesBogota(tsMs: number, minutes: number): number {
  if (minutes <= 0) throw new Error("minutes must be > 0");
  // Derive Bogota local components by formatting, then reconstruct as a Bogota-offset timestamp.
  const parts = dtfDateTime.formatToParts(new Date(tsMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour");
  const minute = get("minute");
  const flooredMinute = Math.floor(minute / minutes) * minutes;
  // Build an ISO string with explicit -05:00 offset (America/Bogota; dataset period has no DST).
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(flooredMinute).padStart(2, "0")}:00-05:00`;
  return Date.parse(iso);
}

export function floorToDayBogota(tsMs: number): number {
  const date = formatDateBogota(tsMs); // YYYY-MM-DD
  return Date.parse(`${date}T00:00:00-05:00`);
}

export function floorToHourBogota(tsMs: number): number {
  return floorToMinutesBogota(tsMs, 60);
}

export function addDaysBogota(dayStartMs: number, days: number): number {
  // dayStartMs is expected to be a Bogota midnight instant.
  return dayStartMs + days * 24 * 60 * 60 * 1000;
}
