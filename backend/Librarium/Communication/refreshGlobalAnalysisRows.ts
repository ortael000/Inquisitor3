// Recomputes and saves the global analysis rows of the gap: the candles that are new, revised, or missing a sentiment.
import { tradingDate } from "../../Shared/Helpers/tradingDate.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { buildGlobalAnalysisRows, findGlobalAnalysisGaps, saveGlobalAnalysisRows } from "./GlobalAnalysisRows.ts";
import { findCandles } from "./MarketCandles.ts";
import { findSentimentResults } from "./SentimentResults.ts";

export interface RefreshGlobalAnalysisRowsOptions {
  companies: readonly Company[];
  /** Days before the newest stored row that are always recomputed. Use the market data update's overlap. */
  overlapDays: number;
  /** Rebuild every selected company from its first candle instead of only the gap. */
  full: boolean;
}

/** Returns the number of rows written. Stops at the first company that fails, after saving the ones before it. */
export function refreshGlobalAnalysisRows(databasePath: string, options: RefreshGlobalAnalysisRowsOptions): number {
  const { companies, overlapDays, full } = options;
  const gaps = findGlobalAnalysisGaps(databasePath, companies.map(company => company.companyId), overlapDays);
  if (full) for (const companyId of gaps.keys()) gaps.set(companyId, null);

  let writtenCount = 0;
  for (const company of companies) {
    const { companyId } = company;
    if (!gaps.has(companyId)) continue;
    const from = gaps.get(companyId) ?? undefined;
    try {
      // The runs from "from" on, plus the latest run before it, so the first recomputed candle keeps its sentiment.
      const readRuns = (windowDays: number) => from === undefined
        ? findSentimentResults(databasePath, { companyId, windowDays })
        : [
            ...findSentimentResults(databasePath, { companyId, windowDays, from }),
            ...findSentimentResults(databasePath, { companyId, windowDays, to: from, limit: 1 }),
          ];
      const rows = buildGlobalAnalysisRows({
        company,
        candles: findCandles(databasePath, companyId, "1h", from),
        dailyCandles: findCandles(databasePath, companyId, "1d", from && tradingDate(from, company.exchange)),
        sentiments1d: readRuns(1),
        sentiments3d: readRuns(3),
        sentiments14d: readRuns(14),
      });
      saveGlobalAnalysisRows(databasePath, rows);
      writtenCount += rows.length;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Global analysis rows failed for ${companyId}: ${reason}`, { cause: error });
    }
  }
  return writtenCount;
}
