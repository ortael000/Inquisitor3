// Turns the start of an hourly candle into the trading-date label that the daily candle of that day uses.
import { EXCHANGE_TIME_ZONES } from "../ValueList/ExchangeTimeZones.ts";
import { isUtcTimestamp } from "./valueChecks.ts";

const formatters = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Returns the calendar date at the exchange, as `YYYY-MM-DDT00:00:00.000Z`, the label of a 1d candle. */
export function tradingDate(startAt: string, exchange: string): string {
  if (!isUtcTimestamp(startAt)) throw new RangeError(`Invalid candle start: ${String(startAt)}.`);
  const timeZone = Object.hasOwn(EXCHANGE_TIME_ZONES, exchange) ? EXCHANGE_TIME_ZONES[exchange] : undefined;
  if (timeZone === undefined) throw new RangeError(`No time zone for exchange "${exchange}".`);

  const parts = dateFormatter(timeZone).formatToParts(new Date(startAt));
  const part = (type: string): string => parts.find(entry => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T00:00:00.000Z`;
}
