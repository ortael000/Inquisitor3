// Checks one Yahoo chart answer and turns it into candles.
import type { Candle, CandleInterval } from "../../Shared/types/domain/CandleTypes.ts";
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";

const hourMs = 60 * 60 * 1000;

interface Session {
  startMs: number;
  endMs: number;
}

/**
 * The answer comes from outside, so it is "unknown" until checked.
 * Incomplete, unfinished, and out-of-hours candles are skipped. A broken value throws.
 */
export function readYahooChart(companyId: string, interval: CandleInterval, chart: unknown, now: Date): Candle[] {
  if (!isRecord(chart) || !isRecord(chart.meta) || !Array.isArray(chart.quotes)) {
    throw new Error("Yahoo answer has no meta or quotes.");
  }
  if (chart.quotes.length === 0) return [];

  const readExchangeDate = createDateReader(chart.meta.exchangeTimezoneName);
  // Only hourly candles need the trading hours of each day.
  const sessions = interval === "1h"
    ? readSessions(chart.meta.tradingPeriods, readExchangeDate)
    : new Map<string, Session>();
  // Keyed by startAt: a duplicate replaces the earlier candle.
  const candles = new Map<string, Candle>();

  for (const quote of chart.quotes) {
    if (!isRecord(quote)) throw new Error("Yahoo quote is not an object.");
    const start = readDate(quote.date);
    const { open, high, low, close, volume } = quote;
    // Yahoo leaves holes as null: skip the candle.
    if ([open, high, low, close, volume].some(value => value === null || value === undefined || Number.isNaN(value))) {
      continue;
    }
    if (typeof open !== "number" || typeof high !== "number" || typeof low !== "number" ||
        typeof close !== "number" || typeof volume !== "number") {
      throw new Error("Yahoo quote has a price or volume that is not a number.");
    }

    let startAt: string;
    if (interval === "1d") {
      const tradingDate = readExchangeDate(start);
      // Today's candle may still change. The next run stores it.
      if (tradingDate >= readExchangeDate(now)) continue;
      startAt = `${tradingDate}T00:00:00.000Z`;
    } else {
      // Skip the candle that is still open.
      if (start.getTime() + hourMs > now.getTime()) continue;
      // Skip candles outside regular hours, including the empty one Yahoo adds at the close.
      const session = sessions.get(readExchangeDate(start));
      if (!session || start.getTime() < session.startMs || start.getTime() >= session.endMs) continue;
      startAt = start.toISOString();
    }

    const pricesAreValid = [open, high, low, close].every(price => Number.isFinite(price) && price > 0);
    if (!pricesAreValid || high < low || !Number.isSafeInteger(volume) || volume < 0) {
      throw new Error(
        `Invalid ${interval} candle at ${startAt}: open ${open}, high ${high}, low ${low}, close ${close}, volume ${volume}.`,
      );
    }
    candles.set(startAt, { companyId, interval, startAt, open, high, low, close, volume });
  }
  return [...candles.values()];
}

// Accepts a Date (from the library) or an ISO string (from a saved sample).
function readDate(value: unknown): Date {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : undefined;
  if (!date || Number.isNaN(date.getTime())) throw new Error("Yahoo quote has no valid date.");
  return date;
}

// Returns a function giving the calendar date (YYYY-MM-DD) of an instant at the exchange.
function createDateReader(timeZone: unknown): (date: Date) => string {
  if (typeof timeZone !== "string" || !timeZone) throw new Error("Yahoo answer has no exchange time zone.");
  // The "en-CA" format writes dates as YYYY-MM-DD.
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return date => format.format(date);
}

// Yahoo lists the regular hours of every trading day, with times in seconds since 1970.
function readSessions(periods: unknown, readExchangeDate: (date: Date) => string): Map<string, Session> {
  if (!Array.isArray(periods)) throw new Error("Yahoo answer has no trading periods.");
  const sessions = new Map<string, Session>();
  // Each day is wrapped in its own list, so flatten one level.
  for (const period of periods.flat()) {
    if (!isRecord(period) || typeof period.start !== "number" || typeof period.end !== "number") {
      throw new Error("Yahoo answer has an invalid trading period.");
    }
    const session = { startMs: period.start * 1000, endMs: period.end * 1000 };
    sessions.set(readExchangeDate(new Date(session.startMs)), session);
  }
  return sessions;
}
