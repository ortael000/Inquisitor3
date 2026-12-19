// Turns the publication date given by the provider into a UTC timestamp with its precision.
import type { NewsItemPublishedPrecision } from "../../Shared/types/news/NewsTypes.ts";
import { isCalendarDate } from "./buildNewsPrompt.ts";

// A date alone, or a date and time with a mandatory zone: Z or a numeric offset. Seconds are optional.
const pattern = /^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|([+-])(\d{2}):([0-5]\d)))?$/;
const maxOffsetMinutes = 14 * 60;
const futureToleranceMs = 86_400_000;
// A date without a time is placed at noon UTC.
const dayTime = "T12:00:00.000Z";

export interface PublishedAt {
  publishedAt: string;
  publishedPrecision: NewsItemPublishedPrecision;
}

/** Undefined for an unknown format, an impossible date or offset, or a date more than 24 hours ahead. */
export function readPublishedAt(value: unknown, now: number): PublishedAt | undefined {
  if (typeof value !== "string") return undefined;
  const match = pattern.exec(value);
  if (!match || !isCalendarDate(match[1])) return undefined;
  const [, date, , offsetHours, offsetMinutes] = match;
  if (offsetHours !== undefined && Number(offsetHours) * 60 + Number(offsetMinutes) > maxOffsetMinutes) return undefined;

  const publishedPrecision: NewsItemPublishedPrecision = value === date ? "day" : "minute";
  const time = Date.parse(publishedPrecision === "day" ? `${date}${dayTime}` : value);
  if (!Number.isFinite(time) || time > now + futureToleranceMs) return undefined;
  return { publishedAt: new Date(time).toISOString(), publishedPrecision };
}
