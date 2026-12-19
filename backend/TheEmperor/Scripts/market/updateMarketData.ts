// Updates the stored candles: reads where each company stopped, fetches what is newer, and saves it.
import { batchMarketCandle } from "../../../AdeptusFinanciorum/index.ts";
import { findMarketCandleLastTime, saveMarketCandle } from "../../../Librarium/Communication/MarketCandle.ts";
import { initializeLibrarium } from "../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import { CANDLE_INTERVALS, type Candle, type CandleRequest } from "../../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../../Shared/types/domain/CompanyTypes.ts";

// Each run fetches the last 5 days again, because Yahoo can correct recent volume.
// The company market sentiment data rows refresh recomputes the same number of days.
export const CANDLE_OVERLAP_DAYS = 5;
const overlapMs = CANDLE_OVERLAP_DAYS * 24 * 60 * 60 * 1000;

/** Returns the number of failures, counted per company and interval. */
export async function updateMarketData(
  { databasePath, companies, full }: {
    databasePath: string;
    companies: readonly Company[];
    /** Ignore what is stored and fetch the whole history again. */
    full: boolean;
  },
): Promise<number> {
  initializeLibrarium(databasePath);
  let failureCount = 0;

  for (const interval of CANDLE_INTERVALS) {
    const lastTimes = full ? new Map<string, string>() : findMarketCandleLastTime(databasePath, interval);
    const requests = companies.map((company): CandleRequest => {
      const lastTime = lastTimes.get(company.companyId);
      // No stored candle: leave "from" out to get the whole history.
      if (lastTime === undefined) return { company, interval };
      return { company, interval, from: new Date(Date.parse(lastTime) - overlapMs).toISOString() };
    });
    const { results, failures } = await batchMarketCandle(requests);

    const candlesByCompany = new Map<string, Candle[]>();
    for (const candle of results) {
      const candles = candlesByCompany.get(candle.companyId);
      if (candles) candles.push(candle);
      else candlesByCompany.set(candle.companyId, [candle]);
    }
    // One save per company, so a database error on one does not lose the others.
    let savedCount = 0;
    for (const [companyId, candles] of candlesByCompany) {
      try {
        saveMarketCandle(databasePath, candles);
        savedCount += candles.length;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        failures.push({ companyId, reason });
      }
    }

    console.log(`${interval}: ${savedCount} candles saved, ${failures.length} failures.`);
    for (const { companyId, reason } of failures) console.error(`  ${companyId}: ${reason}`);
    failureCount += failures.length;
  }
  return failureCount;
}
