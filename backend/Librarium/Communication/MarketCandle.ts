// Saves price candles in Librarium and reports the newest one stored for each company.
import { DatabaseSync } from "node:sqlite";
import { CANDLE_INTERVALS, type Candle, type CandleInterval } from "../../Shared/types/domain/CandleTypes.ts";
import { isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";

const busyTimeoutMs = 5_000;

// The table rules check most values. These are the cases SQLite would let through.
function validateCandle({ companyId, startAt, open, high, low, close }: Candle): void {
  if (!companyId.trim() || !isUtcTimestamp(startAt) || ![open, high, low, close].every(Number.isFinite)) {
    throw new RangeError(`Invalid candle (${companyId}, ${startAt}).`);
  }
}

export function saveMarketCandle(databasePath: string, candles: readonly Candle[]): void {
  if (candles.length === 0) return;
  for (const candle of candles) validateCandle(candle);

  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    // A transaction: either every candle of the batch is stored, or none.
    database.exec("BEGIN IMMEDIATE");
    // "Upsert": insert the candle, or overwrite it if it is already stored.
    // A new volume of 0 keeps the stored one: Yahoo can send 0 for a volume it gave before.
    const upsert = database.prepare(`
      INSERT INTO market_candle_table (companyId, interval, startAt, open, high, low, close, volume)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (companyId, interval, startAt) DO UPDATE SET
        open = excluded.open, high = excluded.high, low = excluded.low,
        close = excluded.close,
        volume = CASE WHEN excluded.volume = 0 THEN market_candle_table.volume ELSE excluded.volume END
    `);
    for (const { companyId, interval, startAt, open, high, low, close, volume } of candles) {
      upsert.run(companyId, interval, startAt, open, high, low, close, volume);
    }
    database.exec("COMMIT");
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}

/** Maps each company to the newest stored startAt of the interval. Companies without candles are absent. */
export function findMarketCandleLastTime(databasePath: string, interval: CandleInterval): Map<string, string> {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    // Reading every row would get slower as the table grows. Instead, "companies" jumps from one
    // companyId to the next through the primary key, then each company's newest time is looked up.
    const rows = database.prepare(`
      WITH RECURSIVE companies (companyId) AS (
        SELECT min(companyId) FROM market_candle_table
        UNION ALL
        SELECT (SELECT min(companyId) FROM market_candle_table WHERE companyId > companies.companyId)
        FROM companies WHERE companyId IS NOT NULL
      )
      SELECT companyId, (
        SELECT max(startAt) FROM market_candle_table
        WHERE market_candle_table.companyId = companies.companyId AND interval = ?
      ) AS startAt
      FROM companies WHERE companyId IS NOT NULL
    `).all(interval);
    const lastTimes = new Map<string, string>();
    for (const { companyId, startAt } of rows) {
      if (typeof companyId === "string" && typeof startAt === "string") lastTimes.set(companyId, startAt);
    }
    return lastTimes;
  } finally {
    database.close();
  }
}

// Checks one stored row and stops the read with a message naming the row if it is not a valid candle.
function readStoredCandle(row: Record<string, unknown>): Candle {
  const { companyId, interval, startAt, open, high, low, close, volume } = row;
  const isNumber = (value: unknown): value is number => typeof value === "number";
  if (typeof companyId !== "string" || typeof startAt !== "string" ||
      !CANDLE_INTERVALS.some(value => value === interval) ||
      ![open, high, low, close, volume].every(isNumber)) {
    throw new Error(`Invalid stored candle (${String(companyId)}, ${String(interval)}, ${String(startAt)}).`);
  }
  return { companyId, interval, startAt, open, high, low, close, volume } as Candle;
}

/** Returns the stored candles of one company and interval with startAt at or after `from`, oldest first. */
export function findMarketCandle(
  databasePath: string,
  companyId: string,
  interval: CandleInterval,
  from?: string,
): Candle[] {
  if (from !== undefined && !isUtcTimestamp(from)) {
    throw new RangeError("Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    // An empty string sorts before every timestamp, so a missing "from" keeps every candle.
    const rows = database.prepare(`
      SELECT companyId, interval, startAt, open, high, low, close, volume
      FROM market_candle_table
      WHERE companyId = ? AND interval = ? AND startAt >= ?
      ORDER BY startAt
    `).all(companyId, interval, from ?? "");
    return rows.map(readStoredCandle);
  } finally {
    database.close();
  }
}
