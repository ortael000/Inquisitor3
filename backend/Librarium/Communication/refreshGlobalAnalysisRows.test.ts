// Tests that the refresh fills the table from candles and sentiment, and recomputes only what changed.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { Sentiment } from "../../Shared/types/analysis-results/SentimentResultTypes.ts";
import type { Candle } from "../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { initializeLibrarium } from "../DatabaseInit/InitializeLibrarium.ts";
import { saveCandles } from "./MarketCandles.ts";
import { refreshGlobalAnalysisRows } from "./refreshGlobalAnalysisRows.ts";
import { saveSentimentResult } from "./SentimentResults.ts";

const folder = mkdtempSync(join(tmpdir(), "librarium-refresh-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const nvidia: Company = {
  companyId: "nvidia", name: "NVIDIA", ticker: "NVDA", exchange: "XNAS", yahooSymbol: "NVDA", sector: "nasdaq-it",
};
const apple: Company = { ...nvidia, companyId: "apple", name: "Apple", ticker: "AAPL", yahooSymbol: "AAPL" };
const options = { companies: [nvidia, apple], overlapDays: 2, full: false };

function candle(companyId: string, startAt: string, volume = 100, interval: "1h" | "1d" = "1h"): Candle {
  return { companyId, interval, startAt, open: 10, high: 12, low: 9, close: 11, volume };
}

// Two candles a day for 12 days, at 14:30Z and 15:30Z.
const days = Array.from({ length: 12 }, (_, index) => `2026-12-${String(index + 1).padStart(2, "0")}`);
const hourlyCandles = (companyId: string): Candle[] =>
  days.flatMap(day => [candle(companyId, `${day}T14:30:00.000Z`), candle(companyId, `${day}T15:30:00.000Z`)]);

function setup(name: string): string {
  const path = join(folder, name);
  initializeLibrarium(path);
  saveCandles(path, [...hourlyCandles("nvidia"), ...hourlyCandles("apple"), candle("nvidia", `${days[0]}T00:00:00.000Z`, 5_000, "1d")]);
  return path;
}

function addRun(path: string, runAt: string, sentiment: Sentiment, windowDays = 3, companyId = "nvidia"): void {
  saveSentimentResult(path, {
    companyId, sector: "nasdaq-it", analysisType: "sentiment", promptId: "nasdaq-it.sentiment", provider: "deepseek",
    model: "deepseek-flash", runAt, windowDays, sentiment, sourceCount: 1, rationale: "Text.",
  });
}

function rows(path: string, companyId = "nvidia"): Record<string, unknown>[] {
  const database = new DatabaseSync(path);
  try {
    return database.prepare("SELECT * FROM global_analysis_rows WHERE companyId = ? ORDER BY startAt").all(companyId)
      .map(entry => ({ ...entry }));
  } finally {
    database.close();
  }
}

function change(path: string, sql: string): void {
  const database = new DatabaseSync(path);
  try {
    database.exec(sql);
  } finally {
    database.close();
  }
}

test("fills every candle on the first run, keeps null before the first sentiment, and sets the daily volume", () => {
  const path = setup("first.sqlite");
  addRun(path, "2026-12-06T10:00:00.000Z", "very-pessimistic", 1);
  addRun(path, "2026-12-05T10:00:00.000Z", "optimistic");
  addRun(path, "2026-12-04T10:00:00.000Z", "very-optimistic", 14);
  assert.equal(refreshGlobalAnalysisRows(path, options), 48);
  const stored = rows(path);
  assert.equal(stored.length, 24);
  assert.deepEqual(stored.map(entry => entry.sentiment1d), [...Array(10).fill(null), ...Array(14).fill(-2)]);
  assert.deepEqual(stored.map(entry => entry.sentiment3d), [...Array(8).fill(null), ...Array(16).fill(1)]);
  assert.deepEqual(stored.map(entry => entry.sentiment14d), [...Array(6).fill(null), ...Array(18).fill(2)]);
  assert.deepEqual(stored.slice(0, 3).map(entry => entry.dailyVolume), [5_000, 5_000, null]);
  assert.equal(rows(path, "apple").length, 24);
});

test("a second run leaves the stored rows unchanged and only rewrites the tail", () => {
  const path = setup("second.sqlite");
  addRun(path, "2026-12-05T10:00:00.000Z", "optimistic");
  refreshGlobalAnalysisRows(path, options);
  const before = rows(path);
  // The tail is the last 2 days: from 2026-12-10T15:30Z, which holds 5 candles of each company.
  assert.equal(refreshGlobalAnalysisRows(path, options), 10);
  assert.deepEqual(rows(path), before);
});

test("a new run changes only the candles from its time on, the earlier ones keep their sentiment", () => {
  const path = setup("new-run.sqlite");
  addRun(path, "2026-12-05T10:00:00.000Z", "optimistic");
  refreshGlobalAnalysisRows(path, options);
  addRun(path, "2026-12-11T15:00:00.000Z", "pessimistic");
  refreshGlobalAnalysisRows(path, options);
  const scores = rows(path).map(entry => entry.sentiment3d);
  assert.deepEqual(scores.slice(0, 20), Array(20).fill(null).fill(1, 8));
  // The run at 15:00Z is inside the 14:30 candle of 11 Dec, so that candle and every later one use it.
  assert.deepEqual(scores.slice(20), [-1, -1, -1, -1]);
});

test("a revised candle volume inside the tail is corrected", () => {
  const path = setup("revised.sqlite");
  refreshGlobalAnalysisRows(path, options);
  saveCandles(path, [candle("nvidia", "2026-12-12T15:30:00.000Z", 777)]);
  saveCandles(path, [candle("nvidia", "2026-12-12T00:00:00.000Z", 4_000, "1d")]);
  refreshGlobalAnalysisRows(path, options);
  const last = rows(path).at(-1);
  assert.equal(last?.volume, 777);
  assert.equal(last?.dailyVolume, 4_000);
});

test("a new candle is added and a missing row triggers a rebuild of that company", () => {
  const path = setup("rebuild.sqlite");
  refreshGlobalAnalysisRows(path, options);
  change(path, "DELETE FROM global_analysis_rows WHERE companyId = 'nvidia' AND startAt = '2026-12-02T14:30:00.000Z'");
  saveCandles(path, [candle("nvidia", "2026-12-13T14:30:00.000Z")]);
  refreshGlobalAnalysisRows(path, options);
  assert.equal(rows(path).length, 25);
  assert.equal(rows(path, "apple").length, 24);
});

test("full rebuilds history that the tail would not reach, such as a backfilled sentiment", () => {
  const path = setup("full.sqlite");
  refreshGlobalAnalysisRows(path, options);
  addRun(path, "2026-12-01T10:00:00.000Z", "very-optimistic");
  refreshGlobalAnalysisRows(path, options);
  assert.equal(rows(path)[0]?.sentiment3d, null);
  refreshGlobalAnalysisRows(path, { ...options, full: true });
  assert.equal(rows(path)[0]?.sentiment3d, 2);
});

test("handles a company without candles and an empty database", () => {
  const path = join(folder, "empty.sqlite");
  initializeLibrarium(path);
  assert.equal(refreshGlobalAnalysisRows(path, options), 0);
});

test("stops with the company named when a company fails, keeping the companies saved before it", () => {
  const path = setup("failure.sqlite");
  change(path, "UPDATE market_candles SET startAt = 'bad' WHERE companyId = 'nvidia' AND startAt = '2026-12-01T14:30:00.000Z'");
  assert.throws(() => refreshGlobalAnalysisRows(path, { ...options, companies: [apple, nvidia] }), /nvidia/);
  assert.equal(rows(path, "apple").length, 24);
  assert.equal(rows(path).length, 0);
});
