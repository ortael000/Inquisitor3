// Builds, saves, and finds the gaps of global analysis rows: one row per 1h candle with daily volume and sentiment scores.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { tradingDate } from "../../Shared/Helpers/tradingDate.ts";
import { isPositiveWholeNumber, isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";
import { SENTIMENT_SCORES, type GlobalAnalysisRow, type GlobalAnalysisRowFilters, type SentimentScore } from "../../Shared/types/analysis-datasets/GlobalAnalysisRowTypes.ts";
import type { SentimentResult } from "../../Shared/types/analysis-results/SentimentResultTypes.ts";
import type { Candle } from "../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const busyTimeoutMs = 5_000;
const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;

export interface BuildGlobalAnalysisRowsInput {
  company: Company;
  /** The 1h candles to turn into rows, in any order. */
  candles: readonly Candle[];
  /** The 1d candles that can supply the daily volume. */
  dailyCandles: readonly Candle[];
  /** Sentiment results of the company for the 1-day window, in any order. */
  sentiments1d: readonly SentimentResult[];
  /** Sentiment results of the company for the 3-day window, in any order. */
  sentiments3d: readonly SentimentResult[];
  /** Sentiment results of the company for the 14-day window, in any order. */
  sentiments14d: readonly SentimentResult[];
}

interface ScoredRun {
  runAtMs: number;
  score: SentimentScore;
}

function toSortedRuns(results: readonly SentimentResult[]): ScoredRun[] {
  return results
    .map(({ runAt, sentiment }) => ({ runAtMs: Date.parse(runAt), score: SENTIMENT_SCORES[sentiment] }))
    .sort((a, b) => a.runAtMs - b.runAtMs);
}

/**
 * The run that applies to the candle [startMs, endMs): the earliest run inside it, otherwise the latest run
 * before it, otherwise null.
 */
function scoreForCandle(runs: readonly ScoredRun[], startMs: number, endMs: number): SentimentScore | null {
  // Binary search for the first run that is not before the candle.
  let low = 0;
  let high = runs.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (runs[middle]!.runAtMs < startMs) low = middle + 1;
    else high = middle;
  }
  const inside = runs[low];
  if (inside !== undefined && inside.runAtMs < endMs) return inside.score;
  return low > 0 ? runs[low - 1]!.score : null;
}

// Checks the fields a reader relies on and stops the read with a message naming the row if one is invalid.
function readStoredRow(row: Record<string, unknown>): GlobalAnalysisRow {
  const { companyId, startAt, sector, sentiment1d, sentiment3d, sentiment14d } = row;
  const isScore = (value: unknown): boolean => value === null || Object.values(SENTIMENT_SCORES).some(score => score === value);
  const problem =
    typeof companyId !== "string" || !companyId.trim() ? "blank or missing company ID" :
    !isUtcTimestamp(startAt) ? "invalid candle time" :
    !SECTORS.some(value => value === sector) ? `unknown sector ${JSON.stringify(sector)}` :
    !isScore(sentiment1d) || !isScore(sentiment3d) || !isScore(sentiment14d) ? "invalid sentiment score" :
    undefined;
  if (problem) throw new Error(`Invalid stored global analysis row (${String(companyId)}, ${String(startAt)}): ${problem}.`);
  return row as unknown as GlobalAnalysisRow;
}

/** Reads stored global analysis rows, newest candle first. */
export function findGlobalAnalysisRows(databasePath: string, filters: GlobalAnalysisRowFilters): GlobalAnalysisRow[] {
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
          FROM global_analysis_rows ${where}) WHERE rank = 1`
      : `global_analysis_rows ${where}`;
    const rows = database.prepare(`
      SELECT companyId, interval, startAt, open, high, low, close, volume, dailyVolume,
        sentiment1d, sentiment3d, sentiment14d, sector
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
export function buildGlobalAnalysisRows(
  { company, candles, dailyCandles, sentiments1d, sentiments3d, sentiments14d }: BuildGlobalAnalysisRowsInput,
): GlobalAnalysisRow[] {
  for (const candle of candles) {
    if (candle.companyId !== company.companyId || candle.interval !== "1h") {
      throw new RangeError(`Expected 1h candles of ${company.companyId}, got (${candle.companyId}, ${candle.interval}).`);
    }
  }
  const dailyVolumes = new Map<string, number>();
  for (const daily of dailyCandles) {
    if (daily.companyId !== company.companyId || daily.interval !== "1d") {
      throw new RangeError(`Expected 1d candles of ${company.companyId}, got (${daily.companyId}, ${daily.interval}).`);
    }
    dailyVolumes.set(daily.startAt, daily.volume);
  }
  const runs1d = toSortedRuns(sentiments1d);
  const runs3d = toSortedRuns(sentiments3d);
  const runs14d = toSortedRuns(sentiments14d);

  return [...candles]
    .sort((a, b) => (a.startAt < b.startAt ? -1 : a.startAt > b.startAt ? 1 : 0))
    .map(({ companyId, startAt, open, high, low, close, volume }): GlobalAnalysisRow => {
      const startMs = Date.parse(startAt);
      const endMs = startMs + hourMs;
      return {
        companyId, interval: "1h", startAt, open, high, low, close, volume,
        dailyVolume: dailyVolumes.get(tradingDate(startAt, company.exchange)) ?? null,
        sentiment1d: scoreForCandle(runs1d, startMs, endMs),
        sentiment3d: scoreForCandle(runs3d, startMs, endMs),
        sentiment14d: scoreForCandle(runs14d, startMs, endMs),
        sector: company.sector,
      };
    });
}

// The table rules check most values. These are the cases SQLite would let through.
function validateRow({ companyId, startAt, open, high, low, close }: GlobalAnalysisRow): void {
  if (!companyId.trim() || !isUtcTimestamp(startAt) || ![open, high, low, close].every(Number.isFinite)) {
    throw new RangeError(`Invalid global analysis row (${companyId}, ${startAt}).`);
  }
}

export function saveGlobalAnalysisRows(databasePath: string, rows: readonly GlobalAnalysisRow[]): void {
  if (rows.length === 0) return;
  for (const row of rows) validateRow(row);

  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    // A transaction: either every row of the batch is stored, or none.
    database.exec("BEGIN IMMEDIATE");
    const upsert = database.prepare(`
      INSERT INTO global_analysis_rows
        (companyId, interval, startAt, open, high, low, close, volume, dailyVolume, sentiment1d, sentiment3d, sentiment14d, sector)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (companyId, interval, startAt) DO UPDATE SET
        open = excluded.open, high = excluded.high, low = excluded.low, close = excluded.close,
        volume = excluded.volume, dailyVolume = excluded.dailyVolume, sentiment1d = excluded.sentiment1d,
        sentiment3d = excluded.sentiment3d, sentiment14d = excluded.sentiment14d, sector = excluded.sector
    `);
    for (const row of rows) {
      upsert.run(row.companyId, row.interval, row.startAt, row.open, row.high, row.low, row.close, row.volume,
        row.dailyVolume, row.sentiment1d, row.sentiment3d, row.sentiment14d, row.sector);
    }
    database.exec("COMMIT");
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}

/**
 * For each company that has 1h candles, the time to recompute global analysis rows from, or null to rebuild everything.
 * A company without candles is absent. The recompute time is null when no row is stored or the row count differs
 * from the candle count, otherwise the newest stored row minus `overlapDays`.
 */
export function findGlobalAnalysisGaps(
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
      "SELECT count(*) AS count FROM market_candles WHERE companyId = ? AND interval = '1h'",
    );
    const summarizeRows = database.prepare(
      "SELECT count(*) AS count, max(startAt) AS lastStartAt FROM global_analysis_rows WHERE companyId = ?",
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
