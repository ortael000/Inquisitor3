// Tests that the refresh fills the table from candles and sentiment, and recomputes only what changed.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { Sentiment } from "../../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Candle } from "../../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../../Shared/types/domain/CompanyTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { saveCompanySentimentNewsResult } from "../CompanySentimentNewsResult.ts";
import { saveMarketCandle } from "../MarketCandle.ts";
import { refreshCompanyMarketSentimentDataRows } from "../refreshCompanyMarketSentimentDataRow.ts";
import { saveCompanySentimentBasicResult } from "../CompanySentimentBasicResult.ts";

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
  saveMarketCandle(path, [...hourlyCandles("nvidia"), ...hourlyCandles("apple"), candle("nvidia", `${days[0]}T00:00:00.000Z`, 5_000, "1d")]);
  return path;
}

function addRun(path: string, runAt: string, sentiment: Sentiment, windowDays = 7, companyId = "nvidia"): void {
  saveCompanySentimentBasicResult(path, [{
    companyId, sector: "nasdaq-it", analysisType: "company-sentiment-basic", promptId: "nasdaq-it.sentiment", provider: "deepseek",
    model: "deepseek-flash", runAt, windowDays, sentiment, sourceCount: 1, rationale: "Text.",
  }]);
}

function rows(path: string, companyId = "nvidia"): Record<string, unknown>[] {
  const database = new DatabaseSync(path);
  try {
    return database.prepare("SELECT * FROM company_market_sentiment_data_table WHERE companyId = ? ORDER BY startAt").all(companyId)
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
  addRun(path, "2026-12-05T10:00:00.000Z", "optimistic");
  // Runs of the old 3-day window are stored but ignored.
  addRun(path, "2026-12-04T10:00:00.000Z", "very-optimistic", 3);
  assert.equal(refreshCompanyMarketSentimentDataRows(path, options), 48);
  const stored = rows(path);
  assert.equal(stored.length, 24);
  assert.deepEqual(stored.map(entry => entry.sentimentBasic7d), [...Array(8).fill(null), ...Array(16).fill(1)]);
  assert.deepEqual(stored.slice(0, 3).map(entry => entry.volumeDaily), [5_000, 5_000, null]);
  assert.equal(rows(path, "apple").length, 24);
});

test("a second run leaves the stored rows unchanged and only rewrites the tail", () => {
  const path = setup("second.sqlite");
  addRun(path, "2026-12-05T10:00:00.000Z", "optimistic");
  refreshCompanyMarketSentimentDataRows(path, options);
  const before = rows(path);
  // The tail is the last 2 days: from 2026-12-10T15:30Z, which holds 5 candles of each company.
  assert.equal(refreshCompanyMarketSentimentDataRows(path, options), 10);
  assert.deepEqual(rows(path), before);
});

test("a new run changes only the candles from its time on, the earlier ones keep their sentiment", () => {
  const path = setup("new-run.sqlite");
  addRun(path, "2026-12-05T10:00:00.000Z", "optimistic");
  refreshCompanyMarketSentimentDataRows(path, options);
  addRun(path, "2026-12-11T15:00:00.000Z", "pessimistic");
  refreshCompanyMarketSentimentDataRows(path, options);
  const scores = rows(path).map(entry => entry.sentimentBasic7d);
  assert.deepEqual(scores.slice(0, 20), Array(20).fill(null).fill(1, 8));
  // The run at 15:00Z is inside the 14:30 candle of 11 Dec, so that candle and every later one use it.
  assert.deepEqual(scores.slice(20), [-1, -1, -1, -1]);
});

test("a revised candle volume inside the tail is corrected", () => {
  const path = setup("revised.sqlite");
  refreshCompanyMarketSentimentDataRows(path, options);
  saveMarketCandle(path, [candle("nvidia", "2026-12-12T15:30:00.000Z", 777)]);
  saveMarketCandle(path, [candle("nvidia", "2026-12-12T00:00:00.000Z", 4_000, "1d")]);
  refreshCompanyMarketSentimentDataRows(path, options);
  const last = rows(path).at(-1);
  assert.equal(last?.volume, 777);
  assert.equal(last?.volumeDaily, 4_000);
});

test("a new candle is added and a missing row triggers a rebuild of that company", () => {
  const path = setup("rebuild.sqlite");
  refreshCompanyMarketSentimentDataRows(path, options);
  change(path, "DELETE FROM company_market_sentiment_data_table WHERE companyId = 'nvidia' AND startAt = '2026-12-02T14:30:00.000Z'");
  saveMarketCandle(path, [candle("nvidia", "2026-12-13T14:30:00.000Z")]);
  refreshCompanyMarketSentimentDataRows(path, options);
  assert.equal(rows(path).length, 25);
  assert.equal(rows(path, "apple").length, 24);
});

test("full rebuilds history that the tail would not reach, such as a backfilled sentiment", () => {
  const path = setup("full.sqlite");
  refreshCompanyMarketSentimentDataRows(path, options);
  addRun(path, "2026-12-01T10:00:00.000Z", "very-optimistic");
  refreshCompanyMarketSentimentDataRows(path, options);
  assert.equal(rows(path)[0]?.sentimentBasic7d, null);
  refreshCompanyMarketSentimentDataRows(path, { ...options, full: true });
  assert.equal(rows(path)[0]?.sentimentBasic7d, 2);
});

function addNews(path: string, runAt: string, sentiment: Sentiment, day: string, publishedAt?: string): void {
  saveCompanySentimentNewsResult(path, [{
    companyId: "nvidia", sector: "nasdaq-it", day, sentiment, rationale: "Text.", latestCollectedAt: runAt,
    articleCount: 1, provider: "deepseek", model: "deepseek-flash", runAt,
    latestPublishedAt: publishedAt ?? runAt,
  }]);
}

test("a partial refresh keeps the ratings made before the recomputed range, for both kinds", () => {
  const path = setup("before-gap.sqlite");
  // Both ratings are far older than the 2-day overlap.
  addRun(path, "2026-12-02T10:00:00.000Z", "optimistic");
  addNews(path, "2026-12-02T10:00:00.000Z", "very-pessimistic", "2026-12-01");
  addNews(path, "2026-12-01T10:00:00.000Z", "neutral", "2026-11-30");
  refreshCompanyMarketSentimentDataRows(path, options);
  const before = rows(path);
  assert.equal(refreshCompanyMarketSentimentDataRows(path, options), 10);
  assert.deepEqual(rows(path), before);
  assert.deepEqual([before.at(-1)?.sentimentBasic7d, before.at(-1)?.sentimentNews1d], [1, -2]);
  assert.deepEqual([before[0]?.sentimentBasic7d, before[0]?.sentimentNews1d], [null, 0]);
});

test("a day rated later still lands on its own day, and every rating is read whatever the run order", () => {
  const path = setup("historical.sqlite");
  // Rated on the 20th, but its latest article is from the 3rd. A rating run on the 5th covers an article of the 5th.
  addNews(path, "2026-12-20T10:00:00.000Z", "very-optimistic", "2026-12-03", "2026-12-03T10:00:00.000Z");
  addNews(path, "2026-12-05T20:00:00.000Z", "pessimistic", "2026-12-05", "2026-12-05T12:00:00.000Z");
  refreshCompanyMarketSentimentDataRows(path, { ...options, full: true });
  const score = (startAt: string): unknown => rows(path).find(row => row.startAt === startAt)?.sentimentNews1d;
  assert.equal(score("2026-12-02T15:30:00.000Z"), null);
  assert.equal(score("2026-12-04T14:30:00.000Z"), 2);
  assert.equal(score("2026-12-05T14:30:00.000Z"), -1);
  assert.equal(score("2026-12-12T15:30:00.000Z"), -1);
  // A partial refresh gives the same rows, though the 5th was run before the 20th.
  const before = rows(path);
  refreshCompanyMarketSentimentDataRows(path, options);
  assert.deepEqual(rows(path), before);
});

test("handles a company without candles and an empty database", () => {
  const path = join(folder, "empty.sqlite");
  initializeLibrarium(path);
  assert.equal(refreshCompanyMarketSentimentDataRows(path, options), 0);
});

test("stops with the company named when a company fails, keeping the companies saved before it", () => {
  const path = setup("failure.sqlite");
  change(path, "UPDATE market_candle_table SET startAt = 'bad' WHERE companyId = 'nvidia' AND startAt = '2026-12-01T14:30:00.000Z'");
  assert.throws(() => refreshCompanyMarketSentimentDataRows(path, { ...options, companies: [apple, nvidia] }), /nvidia/);
  assert.equal(rows(path, "apple").length, 24);
  assert.equal(rows(path).length, 0);
});
