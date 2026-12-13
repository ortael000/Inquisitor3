// Turns the days picked by the user into the UTC timestamps the API expects.
import type { DateRangeType, DayRangeType } from "../../types/explorerTypes.ts";

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseDay(day: string): number {
  const time = DAY_PATTERN.test(day) ? Date.parse(`${day}T00:00:00.000Z`) : Number.NaN;
  if (Number.isNaN(time)) throw new Error(`Invalid day "${day}", expected YYYY-MM-DD`);
  return time;
}

/** Returns from = start day 00:00 UTC (inclusive) and to = the day after the end day (exclusive), so the end day is kept. */
export function buildDateRange(days: DayRangeType): DateRangeType {
  const start = parseDay(days.startDate);
  const end = parseDay(days.endDate);
  if (start > end) throw new Error("The start day must not be after the end day");
  return { from: new Date(start).toISOString(), to: new Date(end + DAY_MS).toISOString() };
}

/** The fixed first day the Explorer starts from. */
const DEFAULT_START_DAY = "2026-12-01";

/** Returns today as the end day and 1 December 2026 as the start day. Before that date, the start day is today, so the range stays valid. */
export function buildDefaultDays(today: Date): DayRangeType {
  const endDate = formatDay(today);
  return { startDate: endDate < DEFAULT_START_DAY ? endDate : DEFAULT_START_DAY, endDate };
}

function formatDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
