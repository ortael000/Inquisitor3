// Tests candle storage and the schema upgrade on temporary database files.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { Candle } from "../../../Shared/types/domain/CandleTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { findMarketCandle, findMarketCandleLastTime, saveMarketCandle } from "../MarketCandle.ts";
import { findCompanySentimentBasicResult, saveCompanySentimentBasicResult } from "../CompanySentimentBasicResult.ts";

const folder = mkdtempSync(join(tmpdir(), "librarium-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const candle: Candle = {
  companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:30:00.000Z",
  open: 10, high: 12, low: 9, close: 11, volume: 100,
};

// Removes what versions 8 and 9 added, to build an older file.
function dropNewsTables(path: string): void {
  for (const table of ["daily_news_sentiment","news_item_companies","news_items","call_log"]) query(path, `DROP TABLE ${table}`);
}

function newDatabase(name: string): string {
  const path = join(folder, name);
  initializeLibrarium(path);
  return path;
}

function query(path: string, sql: string): Record<string, unknown>[] {
  const database = new DatabaseSync(path);
  try {
    return database.prepare(sql).all().map(row => ({ ...row }));
  } finally {
    database.close();
  }
}

test("stores candles and reads them back unchanged", () => {
  const path = newDatabase("round-trip.sqlite");
  saveMarketCandle(path, [candle]);
  assert.deepEqual(query(path, "SELECT * FROM market_candles"), [{ ...candle }]);
});

test("overwrites an existing candle and adds no duplicate", () => {
  const path = newDatabase("overwrite.sqlite");
  saveMarketCandle(path, [candle]);
  saveMarketCandle(path, [candle]);
  saveMarketCandle(path, [{ ...candle, close: 11.5, volume: 250 }]);
  assert.deepEqual(query(path, "SELECT close, volume FROM market_candles"), [{ close: 11.5, volume: 250 }]);
});

test("stores nothing when one candle of the batch is invalid", () => {
  const path = newDatabase("rollback.sqlite");
  const invalid: Partial<Candle>[] = [
    { open: 0 }, { high: 8 }, { volume: -1 }, { volume: 1.5 }, { close: Infinity }, { startAt: "yesterday" },
  ];
  for (const changes of invalid) {
    const bad = { ...candle, startAt: "2026-12-10T15:30:00.000Z", ...changes };
    assert.throws(() => saveMarketCandle(path, [candle, bad]), JSON.stringify(changes));
  }
  assert.deepEqual(query(path, "SELECT * FROM market_candles"), []);
  saveMarketCandle(path, []);
});

test("returns the newest time of each company for one interval", () => {
  const path = newDatabase("last-times.sqlite");
  assert.equal(findMarketCandleLastTime(path, "1h").size, 0);
  saveMarketCandle(path, [
    candle,
    { ...candle, startAt: "2026-12-11T14:30:00.000Z" },
    { ...candle, companyId: "apple" },
    { ...candle, companyId: "valeo", interval: "1d", startAt: "2026-12-09T00:00:00.000Z" },
  ]);
  assert.deepEqual(findMarketCandleLastTime(path, "1h"), new Map([
    ["apple", "2026-12-10T14:30:00.000Z"], ["nvidia", "2026-12-11T14:30:00.000Z"],
  ]));
  assert.deepEqual(findMarketCandleLastTime(path, "1d"), new Map([["valeo", "2026-12-09T00:00:00.000Z"]]));
});

test("a new file is version 13 and can be initialized again", () => {
  const path = newDatabase("fresh.sqlite");
  saveMarketCandle(path, [candle]);
  initializeLibrarium(path);
  assert.deepEqual(query(path, "PRAGMA user_version"), [{ user_version: 13 }]);
  assert.equal(query(path, "SELECT * FROM market_candles").length, 1);
});

test("upgrades versions 2, 3, and 4 to version 13 and keeps the sentiment results", () => {
  for (const version of [2, 3, 4]) {
    // Build an old file: today's schema without the parts that version did not have.
    const path = newDatabase(`version-${version}.sqlite`);
    saveCompanySentimentBasicResult(path, [{
      companyId: "nvidia", sector: "nasdaq-it", analysisType: "sentiment", promptId: "nasdaq-it.sentiment",
      provider: "deepseek", model: "deepseek-flash", runAt: "2026-12-10T10:00:00.000Z", windowDays: 3,
      sentiment: "neutral", sourceCount: 1, rationale: "Nothing new.",
    }]);
    query(path, "DROP TABLE company_market_sentiment_data_table");
    if (version < 4) query(path, "DROP TABLE market_candles");
    if (version === 2) query(path, "DROP INDEX sentiment_results_runAt");
    dropNewsTables(path);
    query(path, `PRAGMA user_version = ${version}`);

    initializeLibrarium(path);
    saveMarketCandle(path, [candle]);
    assert.deepEqual(query(path, "PRAGMA user_version"), [{ user_version: 13 }]);
    assert.equal(query(path, "SELECT name FROM sqlite_master WHERE name = 'company_market_sentiment_data_table'").length, 1);
    assert.equal(findCompanySentimentBasicResult(path, {}).length, 1);
    assert.equal(query(path, "SELECT name FROM sqlite_master WHERE name = 'sentiment_results_runAt'").length, 1);
  }
});

test("refuses an unknown schema version", () => {
  const path = newDatabase("unknown.sqlite");
  query(path, "PRAGMA user_version = 14");
  assert.throws(() => initializeLibrarium(path), /Unsupported Librarium schema version: 14/);
});

test("a version 4 file keeps its candles when it upgrades", () => {
  const path = newDatabase("version-4-candles.sqlite");
  saveMarketCandle(path, [candle]);
  query(path, "DROP TABLE company_market_sentiment_data_table");
  dropNewsTables(path);
  query(path, "PRAGMA user_version = 4");
  initializeLibrarium(path);
  assert.equal(query(path, "SELECT * FROM market_candles").length, 1);
});

test("finds the candles of one company and interval from a start, oldest first", () => {
  const path = newDatabase("find-candles.sqlite");
  const later = { ...candle, startAt: "2026-12-11T14:30:00.000Z" };
  const daily = { ...candle, interval: "1d" as const, startAt: "2026-12-10T00:00:00.000Z" };
  saveMarketCandle(path, [later, candle, { ...candle, companyId: "apple" }, daily]);
  assert.deepEqual(findMarketCandle(path, "nvidia", "1h"), [candle, later]);
  assert.deepEqual(findMarketCandle(path, "nvidia", "1h", later.startAt), [later]);
  assert.deepEqual(findMarketCandle(path, "nvidia", "1d"), [daily]);
  assert.deepEqual(findMarketCandle(path, "valeo", "1h"), []);
  assert.throws(() => findMarketCandle(path, "nvidia", "1h", "yesterday"), RangeError);
});
