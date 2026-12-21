// Builds, saves, and finds the gaps of company market sentiment data rows: one row per 1h candle with daily volume and sentiment scores.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { tradingDate } from "../../Shared/Helpers/tradingDate.ts";
import { isPositiveWholeNumber, isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";
import { SENTIMENT_SCORES, type CompanyMarketSentimentDataRow, type CompanyMarketSentimentDataRowFilters, type SentimentScore } from "../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import type { CompanySentimentNewsResult } from "../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import type { Sentiment, CompanySentimentBasicResult } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Candle } from "../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const busyTimeoutMs = 5_000;
const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;

export interface BuildCompanyMarketSentimentDataRowsInput {
  company: Company;
  /** The 1h candles to turn into rows, in any order. */
  candles: readonly Candle[];
  /** The 1d candles that can supply the daily volume. */
  dailyCandles: readonly Candle[];
  /** Sentiment results of the company for the 7-day window, in any order. */
  sentimentsBasic7d: readonly CompanySentimentBasicResult[];
  /** Daily news sentiment ratings of the company, of any day, in any order. */
  sentimentsNews1d: readonly CompanySentimentNewsResult[];
}

interface ScoredRun {
  runAtMs: number;
  score: SentimentScore;
}

// Oldest first by the time that places each rating. Ratings at the same time are ordered by the day rated, so the latest day
// wins, then by run time, so the later run wins.
function toSortedRuns<Result extends { runAt: string; sentiment: Sentiment; day?: string }>(
  results: readonly Result[],
  timeOf: (result: Result) => string,
): ScoredRun[] {
  return [...results]
    .sort((a, b) => Date.parse(timeOf(a)) - Date.parse(timeOf(b)) || (a.day ?? "").localeCompare(b.day ?? "") ||
      Date.parse(a.runAt) - Date.parse(b.runAt))
    .map(result => ({ runAtMs: Date.parse(timeOf(result)), score: SENTIMENT_SCORES[result.sentiment] }));
}

/** The score of the latest run placed at or before the candle's end, or null when there is none. It never expires. */
function scoreForCandle(runs: readonly ScoredRun[], endMs: number): SentimentScore | null {
  // Binary search for the first run after the candle's end.
  let low = 0;
  let high = runs.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (runs[middle]!.runAtMs <= endMs) low = middle + 1;
    else high = middle;
  }
  return low > 0 ? runs[low - 1]!.score : null;
}

// Checks the fields a reader relies on and stops the read with a message naming the row if one is invalid.
function readStoredRow(row: Record<string, unknown>): CompanyMarketSentimentDataRow {
  const { companyId, startAt, sector, sentimentBasic7d, sentimentNews1d } = row;
  const isScore = (value: unknown): boolean => value === null || Object.values(SENTIMENT_SCORES).some(score => score === value);
  const problem =
    typeof companyId !== "string" || !companyId.trim() ? "blank or missing company ID" :
    !isUtcTimestamp(startAt) ? "invalid candle time" :
    !SECTORS.some(value => value === sector) ? `unknown sector ${JSON.stringify(sector)}` :
    !isScore(sentimentBasic7d) || !isScore(sentimentNews1d) ? "invalid sentiment score" :
    undefined;
  if (problem) throw new Error(`Invalid stored company market sentiment data row (${String(companyId)}, ${String(startAt)}): ${problem}.`);
  return row as unknown as CompanyMarketSentimentDataRow;
}

/** Reads stored company market sentiment data rows, newest candle first. */
export function findCompanyMarketSentimentDataRows(databasePath: string, filters: CompanyMarketSentimentDataRowFilters): CompanyMarketSentimentDataRow[] {
  const { companyId, sector, from, to, latest, limit } = filters;
  if (from !== undefined && !isUtcTimestamp(from) || to !== undefined && !isUtcTimestamp(to)) {
    throw new RangeError("Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
  if (from !== undefined && to !== undefined && from >= to) {
    throw new RangeError("The start date must be earlier than the end date.");
  }
  if (limit !== undefined && !isPositiveWholeNumber(limit)) {
    throw new RangeError("The limit must be a positive whole number.");
  }
  const conditions = [
    ["companyId = ?", companyId],
    ["sector = ?", sector],
    ["startAt >= ?", from],
    ["startAt < ?", to],
  ] as const;
  const clauses: string[] = [];
  const parameters: SQLInputValue[] = [];
  for (const [clause, value] of conditions) {
    if (value !== undefined) {
      clauses.push(clause);
      parameters.push(value);
    }
  }

  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const source = latest
      ? `(SELECT *, ROW_NUMBER() OVER (PARTITION BY companyId ORDER BY startAt DESC) AS rank
          FROM company_market_sentiment_data_table ${where}) WHERE rank = 1`
      : `company_market_sentiment_data_table ${where}`;
    const rows = database.prepare(`
      SELECT companyId, interval, startAt, open, high, low, close, volume, volumeDaily,
        sentimentBasic7d, sentimentNews1d, sector
      FROM ${source}
      ORDER BY startAt DESC, companyId
      ${limit === undefined ? "" : "LIMIT ?"}
    `).all(...parameters, ...(limit === undefined ? [] : [limit]));
    return rows.map(readStoredRow);
  } finally {
    database.close();
  }
}

/** Pure: joins the candles with the daily volume and the sentiment that applies to each. Oldest candle first. */
export function buildCompanyMarketSentimentDataRows(
  { company, candles, dailyCandles, sentimentsBasic7d, sentimentsNews1d }: BuildCompanyMarketSentimentDataRowsInput,
): CompanyMarketSentimentDataRow[] {
  for (const candle of candles) {
    if (candle.companyId !== company.companyId || candle.interval !== "1h") {
      throw new RangeError(`Expected 1h candles of ${company.companyId}, got (${candle.companyId}, ${candle.interval}).`);
    }
  }
  const volumeDailys = new Map<string, number>();
  for (const daily of dailyCandles) {
    if (daily.companyId !== company.companyId || daily.interval !== "1d") {
      throw new RangeError(`Expected 1d candles of ${company.companyId}, got (${daily.companyId}, ${daily.interval}).`);
    }
    volumeDailys.set(daily.startAt, daily.volume);
  }
  // A basic rating is placed at its run time. A news rating is placed at the publication time of its latest article.
  const runsBasic7d = toSortedRuns(sentimentsBasic7d, result => result.runAt);
  const runsNews1d = toSortedRuns(sentimentsNews1d, result => result.latestPublishedAt);

  return [...candles]
    .sort((a, b) => (a.startAt < b.startAt ? -1 : a.startAt > b.startAt ? 1 : 0))
    .map(({ companyId, startAt, open, high, low, close, volume }): CompanyMarketSentimentDataRow => {
      const endMs = Date.parse(startAt) + hourMs;
      return {
        companyId, interval: "1h", startAt, open, high, low, close, volume,
        volumeDaily: volumeDailys.get(tradingDate(startAt, company.exchange)) ?? null,
        sentimentBasic7d: scoreForCandle(runsBasic7d, endMs),
        sentimentNews1d: scoreForCandle(runsNews1d, endMs),
        sector: company.sector,
      };
    });
}

// The table rules check most values. These are the cases SQLite would let through.
function validateRow({ companyId, startAt, open, high, low, close }: CompanyMarketSentimentDataRow): void {
  if (!companyId.trim() || !isUtcTimestamp(startAt) || ![open, high, low, close].every(Number.isFinite)) {
    throw new RangeError(`Invalid company market sentiment data row (${companyId}, ${startAt}).`);
  }
}

export function saveCompanyMarketSentimentDataRows(databasePath: string, rows: readonly CompanyMarketSentimentDataRow[]): void {
  if (rows.length === 0) return;
  for (const row of rows) validateRow(row);

  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    // A transaction: either every row of the batch is stored, or none.
    database.exec("BEGIN IMMEDIATE");
    const upsert = database.prepare(`
      INSERT INTO company_market_sentiment_data_table
        (companyId, interval, startAt, open, high, low, close, volume, volumeDaily, sentimentBasic7d,
         sentimentNews1d, sector)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (companyId, interval, startAt) DO UPDATE SET
        open = excluded.open, high = excluded.high, low = excluded.low, close = excluded.close,
        volume = excluded.volume, volumeDaily = excluded.volumeDaily,
        sentimentBasic7d = excluded.sentimentBasic7d,
        sentimentNews1d = excluded.sentimentNews1d, sector = excluded.sector
    `);
    for (const row of rows) {
      upsert.run(row.companyId, row.interval, row.startAt, row.open, row.high, row.low, row.close, row.volume,
        row.volumeDaily, row.sentimentBasic7d, row.sentimentNews1d, row.sector);
    }
    database.exec("COMMIT");
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}

/**
 * For each company that has 1h candles, the time to recompute company market sentiment data rows from, or null to rebuild everything.
 * A company without candles is absent. The recompute time is null when no row is stored or the row count differs
 * from the candle count, otherwise the newest stored row minus `overlapDays`.
 */
export function findCompanyMarketSentimentDataRowGaps(
  databasePath: string,
  companyIds: readonly string[],
  overlapDays: number,
): Map<string, string | null> {
  if (!Number.isFinite(overlapDays) || overlapDays < 0) {
    throw new RangeError("The overlap must be a number of days, 0 or more.");
  }
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    const countCandles = database.prepare(
      "SELECT count(*) AS count FROM market_candle_table WHERE companyId = ? AND interval = '1h'",
    );
    const summarizeRows = database.prepare(
      "SELECT count(*) AS count, max(startAt) AS lastStartAt FROM company_market_sentiment_data_table WHERE companyId = ?",
    );
    const gaps = new Map<string, string | null>();
    for (const companyId of companyIds) {
      const candleCount = Number(countCandles.get(companyId)?.count);
      if (candleCount === 0) continue;
      const stored = summarizeRows.get(companyId);
      const lastStartAt = stored?.lastStartAt;
      if (typeof lastStartAt !== "string" || Number(stored?.count) !== candleCount) {
        gaps.set(companyId, null);
      } else {
        gaps.set(companyId, new Date(Date.parse(lastStartAt) - overlapDays * dayMs).toISOString());
      }
    }
    return gaps;
  } finally {
    database.close();
  }
}
