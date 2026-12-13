// Fetches the candles of one company and interval from Yahoo Finance.
import YahooFinance from "yahoo-finance2";
import type { Candle, CandleRequest } from "../../Shared/types/domain/CandleTypes.ts";
import { isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";
import { readYahooChart } from "../Helpers/readYahooChart.ts";

// Yahoo keeps about 730 days of hourly history. Staying just below avoids a rejected request.
const historyMs = 727 * 24 * 60 * 60 * 1000;
const yahooFinance = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

export async function fetchYahooCandles(request: CandleRequest, now: Date): Promise<Candle[]> {
  const { company, interval, from } = request;
  if (from !== undefined && !isUtcTimestamp(from)) throw new RangeError(`Invalid start time: ${from}.`);
  const earliest = new Date(now.getTime() - historyMs);
  const wanted = from === undefined ? earliest : new Date(from);

  const chart: unknown = await yahooFinance.chart(
    company.yahooSymbol,
    { period1: wanted > earliest ? wanted : earliest, period2: now, interval, includePrePost: false },
    // readYahooChart checks the answer itself, so the library's own check is turned off.
    { validateResult: false },
  );
  return readYahooChart(company.companyId, interval, chart, now);
}
