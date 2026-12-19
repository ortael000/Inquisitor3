// Recomputes and saves the company market sentiment data rows of the gap: the candles that are new, revised, or missing a sentiment.
import { tradingDate } from "../../Shared/Helpers/tradingDate.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { buildCompanyMarketSentimentDataRows, findCompanyMarketSentimentDataRowGaps, saveCompanyMarketSentimentDataRows } from "./CompanyMarketSentimentDataRow.ts";
import { findCompanySentimentNewsResults } from "./CompanySentimentNewsResult.ts";
import { findMarketCandle } from "./MarketCandle.ts";
import { findCompanySentimentBasicResult } from "./CompanySentimentBasicResult.ts";

export interface RefreshCompanyMarketSentimentDataRowsOptions {
  companies: readonly Company[];
  /** Days before the newest stored row that are always recomputed. Use the market data update's overlap. */
  overlapDays: number;
  /** Rebuild every selected company from its first candle instead of only the gap. */
  full: boolean;
}

/** Returns the number of rows written. Stops at the first company that fails, after saving the ones before it. */
export function refreshCompanyMarketSentimentDataRows(databasePath: string, options: RefreshCompanyMarketSentimentDataRowsOptions): number {
  const { companies, overlapDays, full } = options;
  const gaps = findCompanyMarketSentimentDataRowGaps(databasePath, companies.map(company => company.companyId), overlapDays);
  if (full) for (const companyId of gaps.keys()) gaps.set(companyId, null);

  let writtenCount = 0;
  for (const company of companies) {
    const { companyId } = company;
    if (!gaps.has(companyId)) continue;
    const from = gaps.get(companyId) ?? undefined;
    try {
      // The runs from "from" on, plus the latest run before it, so the first recomputed candle keeps its sentiment.
      const readRuns = (windowDays: number) => from === undefined
        ? findCompanySentimentBasicResult(databasePath, { companyId, windowDays })
        : [
            ...findCompanySentimentBasicResult(databasePath, { companyId, windowDays, from }),
            ...findCompanySentimentBasicResult(databasePath, { companyId, windowDays, to: from, limit: 1 }),
          ];
      const readNewsRuns = () => from === undefined
        ? findCompanySentimentNewsResults(databasePath, { companyId })
        : [
            ...findCompanySentimentNewsResults(databasePath, { companyId, from }),
            ...findCompanySentimentNewsResults(databasePath, { companyId, to: from, limit: 1 }),
          ];
      const rows = buildCompanyMarketSentimentDataRows({
        company,
        candles: findMarketCandle(databasePath, companyId, "1h", from),
        dailyCandles: findMarketCandle(databasePath, companyId, "1d", from && tradingDate(from, company.exchange)),
        sentimentsBasic7d: readRuns(7),
        sentimentsNews1d: readNewsRuns(),
      });
      saveCompanyMarketSentimentDataRows(databasePath, rows);
      writtenCount += rows.length;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Company market sentiment data rows failed for ${companyId}: ${reason}`, { cause: error });
    }
  }
  return writtenCount;
}
