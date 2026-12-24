// Tests candle storage on temporary database files.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { Candle } from "../../../Shared/types/domain/CandleTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { findMarketCandle, findMarketCandleLastTime, saveMarketCandle } from "../MarketCandle.ts";

const folder = mkdtempSync(join(tmpdir(), "librarium-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const candle: Candle = {
  companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:30:00.000Z",
  open: 10, high: 12, low: 9, close: 11, volume: 100,
};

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
  assert.deepEqual(query(path, "SELECT * FROM market_candle_table"), [{ ...candle }]);
});

test("overwrites an existing candle and adds no duplicate", () => {
  const path = newDatabase("overwrite.sqlite");
  saveMarketCandle(path, [candle]);
  saveMarketCandle(path, [candle]);
  saveMarketCandle(path, [{ ...candle, close: 11.5, volume: 250 }]);
  assert.deepEqual(query(path, "SELECT close, volume FROM market_candle_table"), [{ close: 11.5, volume: 250 }]);
});

test("keeps the stored volume when the new volume is 0", () => {
  const path = newDatabase("keep-volume.sqlite");
  const stored = () => query(path, "SELECT close, volume FROM market_candle_table");
  saveMarketCandle(path, [candle]);
  saveMarketCandle(path, [{ ...candle, close: 11.5, volume: 0 }]);
  assert.deepEqual(stored(), [{ close: 11.5, volume: 100 }]);
  saveMarketCandle(path, [{ ...candle, volume: 40 }]);
  assert.deepEqual(stored(), [{ close: 11, volume: 40 }]);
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
  assert.deepEqual(query(path, "SELECT * FROM market_candle_table"), []);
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

test("a new file is version 15 and can be initialized again", () => {
  const path = newDatabase("fresh.sqlite");
  saveMarketCandle(path, [candle]);
  initializeLibrarium(path);
  assert.deepEqual(query(path, "PRAGMA user_version"), [{ user_version: 15 }]);
  assert.equal(query(path, "SELECT * FROM market_candle_table").length, 1);
});

test("refuses an unknown schema version", () => {
  const path = newDatabase("unknown.sqlite");
  query(path, "PRAGMA user_version = 16");
  assert.throws(() => initializeLibrarium(path), /Unsupported Librarium schema version: 16/);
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
