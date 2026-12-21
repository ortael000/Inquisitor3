// Tests how candles, daily volume, and sentiment runs become company market sentiment data rows, and how the gap is found.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { CompanyMarketSentimentDataRow } from "../../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import type { CompanySentimentNewsResult } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import type { Sentiment, CompanySentimentBasicResult } from "../../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Candle } from "../../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../../Shared/types/domain/CompanyTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { buildCompanyMarketSentimentDataRows, findCompanyMarketSentimentDataRowGaps, findCompanyMarketSentimentDataRows, saveCompanyMarketSentimentDataRows } from "../CompanyMarketSentimentDataRow.ts";
import { saveMarketCandle } from "../MarketCandle.ts";

const folder = mkdtempSync(join(tmpdir(), "librarium-analysis-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const company: Company = {
  companyId: "nvidia", name: "NVIDIA", ticker: "NVDA", exchange: "XNAS", yahooSymbol: "NVDA", sector: "nasdaq-it",
};

// New York candles of 2026-12-10: 14:30Z is 09:30 local.
function hourly(startAt: string, volume = 100): Candle {
  return { companyId: "nvidia", interval: "1h", startAt, open: 10, high: 12, low: 9, close: 11, volume };
}

function daily(date: string, volume: number): Candle {
  return { ...hourly(`${date}T00:00:00.000Z`), interval: "1d", volume };
}

function run(runAt: string, sentiment: Sentiment, windowDays: number): CompanySentimentBasicResult {
  return {
    companyId: "nvidia", sector: "nasdaq-it", analysisType: "company-sentiment-basic", promptId: "nasdaq-it.sentiment",
    provider: "deepseek", model: "deepseek-flash", runAt, windowDays, sentiment, sourceCount: 1, rationale: "Text.",
  };
}

const hours = (startHour: number, count: number): Candle[] =>
  Array.from({ length: count }, (_, index) => hourly(`2026-12-10T${String(startHour + index).padStart(2, "0")}:00:00.000Z`));

test("applies the latest run made by the end of each candle", () => {
  // Runs at 07:30 and 10:30: candles 07, 08, 09 use the first, candle 10 uses the second.
  const rows = buildCompanyMarketSentimentDataRows({
    company, candles: hours(7, 5), dailyCandles: [],
    sentimentsBasic7d: [run("2026-12-10T10:30:00.000Z", "optimistic", 7), run("2026-12-10T07:30:00.000Z", "pessimistic", 7)], sentimentsNews1d: [],
  });
  assert.deepEqual(rows.map(row => row.sentimentBasic7d), [-1, -1, -1, 1, 1]);
});

test("takes the later of two runs inside the same candle", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, candles: hours(7, 2), dailyCandles: [], sentimentsNews1d: [],
    sentimentsBasic7d: [run("2026-12-10T07:40:00.000Z", "very-optimistic", 7), run("2026-12-10T07:10:00.000Z", "neutral", 7)],
  });
  assert.deepEqual(rows.map(row => row.sentimentBasic7d), [2, 2]);
});

test("keeps candles before the first run with null, and a run at the exact end applies to that candle", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, candles: hours(7, 3), dailyCandles: [], sentimentsNews1d: [],
    sentimentsBasic7d: [run("2026-12-10T09:00:00.000Z", "very-pessimistic", 7)],
  });
  assert.deepEqual(rows.map(row => row.sentimentBasic7d), [null, -2, -2]);
});

// A rating of `day` made at `runAt`, whose latest article was published at `latestPublishedAt` (the run time by default).
function news(runAt: string, sentiment: Sentiment, day = "2026-12-17", latestPublishedAt = runAt): CompanySentimentNewsResult {
  return {
    companyId: "nvidia", sector: "nasdaq-it", day, sentiment, rationale: "Text.", latestCollectedAt: runAt, latestPublishedAt,
    articleCount: 1, provider: "deepseek", model: "deepseek-flash", runAt,
  };
}

test("fills both kinds with the same rule (worked example of 17 December)", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, dailyCandles: [],
    candles: [9, 10, 11, 12].map(hour => hourly(`2026-12-17T${String(hour).padStart(2, "0")}:00:00.000Z`)),
    sentimentsBasic7d: [run("2026-12-17T11:20:00.000Z", "pessimistic", 7), run("2026-12-17T08:30:00.000Z", "optimistic", 7)],
    sentimentsNews1d: [news("2026-12-17T10:30:00.000Z", "neutral"), news("2026-12-17T07:00:00.000Z", "very-optimistic")],
  });
  assert.deepEqual(rows.map(row => row.sentimentBasic7d), [1, 1, -1, -1]);
  assert.deepEqual(rows.map(row => row.sentimentNews1d), [2, 0, 0, 0]);
});

test("among news ratings saved at the same time, the latest day wins", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, candles: hours(7, 1), dailyCandles: [], sentimentsBasic7d: [],
    sentimentsNews1d: [news("2026-12-10T06:00:00.000Z", "optimistic", "2026-12-09"), news("2026-12-10T06:00:00.000Z", "pessimistic", "2026-12-08")],
  });
  assert.equal(rows[0]?.sentimentNews1d, 1);
});

test("places a news rating at the publication time of its articles, not at its run time", () => {
  // Both ratings run at 10:30 on the 17th, but the first covers articles of 09:15 and the second of 11:20.
  const rows = buildCompanyMarketSentimentDataRows({
    company, dailyCandles: [], sentimentsBasic7d: [],
    candles: [8, 9, 10, 11, 12].map(hour => hourly(`2026-12-17T${String(hour).padStart(2, "0")}:00:00.000Z`)),
    sentimentsNews1d: [
      news("2026-12-17T10:30:00.000Z", "pessimistic", "2026-12-17", "2026-12-17T11:20:00.000Z"),
      news("2026-12-17T10:30:00.000Z", "optimistic", "2026-12-17", "2026-12-17T09:15:00.000Z"),
    ],
  });
  // The candle 09:00-10:00 contains 09:15, the candle 11:00-12:00 contains 11:20.
  assert.deepEqual(rows.map(row => row.sentimentNews1d), [null, 1, 1, -1, -1]);
});

test("several ratings of the same day are both visible, and a day rated later lands on its own day", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, dailyCandles: [], sentimentsBasic7d: [],
    candles: ["2026-12-03T10:00:00.000Z", "2026-12-03T20:00:00.000Z", "2026-12-04T10:00:00.000Z", "2026-12-10T10:00:00.000Z"].map(startAt => hourly(startAt)),
    sentimentsNews1d: [
      // Rated on the 10th for the 3rd (the article of 08:00), then again on the 10th once a later article exists (18:00).
      news("2026-12-10T09:00:00.000Z", "optimistic", "2026-12-03", "2026-12-03T08:00:00.000Z"),
      news("2026-12-10T09:05:00.000Z", "pessimistic", "2026-12-03", "2026-12-03T18:00:00.000Z"),
    ],
  });
  assert.deepEqual(rows.map(row => row.sentimentNews1d), [1, -1, -1, -1]);
});

test("a news rating with a date-only article applies from the candle containing the end of that day", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, dailyCandles: [], sentimentsBasic7d: [],
    candles: ["2026-12-03T22:00:00.000Z", "2026-12-03T23:00:00.000Z", "2026-12-04T00:00:00.000Z"].map(startAt => hourly(startAt)),
    sentimentsNews1d: [news("2026-12-08T09:00:00.000Z", "optimistic", "2026-12-03", "2026-12-03T23:59:59.999Z")],
  });
  assert.deepEqual(rows.map(row => row.sentimentNews1d), [null, 1, 1]);
});

test("among news ratings at the same publication time, the later run wins", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, candles: hours(7, 1), dailyCandles: [], sentimentsBasic7d: [],
    sentimentsNews1d: [
      news("2026-12-10T05:00:00.000Z", "optimistic", "2026-12-09", "2026-12-09T20:00:00.000Z"),
      news("2026-12-10T06:00:00.000Z", "pessimistic", "2026-12-09", "2026-12-09T20:00:00.000Z"),
    ],
  });
  assert.equal(rows[0]?.sentimentNews1d, -1);
});

test("joins the daily volume by the trading date at the exchange, or null", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company,
    // 02:00Z is still 09 Dec evening in New York; 14:30Z is 10 Dec.
    candles: [hourly("2026-12-10T02:00:00.000Z"), hourly("2026-12-10T14:30:00.000Z"), hourly("2026-12-11T14:30:00.000Z")],
    dailyCandles: [daily("2026-12-09", 900), daily("2026-12-10", 1_000)],
    sentimentsBasic7d: [], sentimentsNews1d: [],
  });
  assert.deepEqual(rows.map(row => row.volumeDaily), [900, 1_000, null]);
});

test("copies the candle fields and the company's sector, oldest first", () => {
  const rows = buildCompanyMarketSentimentDataRows({
    company, candles: [hourly("2026-12-10T15:00:00.000Z", 5), hourly("2026-12-10T14:00:00.000Z", 7)],
    dailyCandles: [], sentimentsBasic7d: [], sentimentsNews1d: [],
  });
  assert.deepEqual(rows[0], {
    companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:00:00.000Z", open: 10, high: 12, low: 9, close: 11,
    volume: 7, volumeDaily: null, sentimentBasic7d: null, sentimentNews1d: null, sector: "nasdaq-it",
  });
  assert.equal(rows[1]?.volume, 5);
});

test("refuses candles of another company or interval", () => {
  const input = { company, dailyCandles: [], sentimentsBasic7d: [], sentimentsNews1d: [] };
  assert.throws(() => buildCompanyMarketSentimentDataRows({ ...input, candles: [{ ...hourly("2026-12-10T14:00:00.000Z"), companyId: "apple" }] }), RangeError);
  assert.throws(() => buildCompanyMarketSentimentDataRows({ ...input, candles: [daily("2026-12-10", 1)] }), RangeError);
  assert.throws(() => buildCompanyMarketSentimentDataRows({ ...input, candles: [], dailyCandles: [hourly("2026-12-10T14:00:00.000Z")] }), RangeError);
});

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

const row: CompanyMarketSentimentDataRow = {
  companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:30:00.000Z", open: 10, high: 12, low: 9, close: 11,
  volume: 100, volumeDaily: 1_000, sentimentBasic7d: 1, sentimentNews1d: null, sector: "nasdaq-it",
};

test("stores rows and reads them back, overwriting a row with the same key", () => {
  const path = newDatabase("save.sqlite");
  saveCompanyMarketSentimentDataRows(path, [row]);
  saveCompanyMarketSentimentDataRows(path, [row]);
  const updated = { ...row, close: 11.5, sentimentBasic7d: 2, sentimentNews1d: -1 } as const;
  saveCompanyMarketSentimentDataRows(path, [updated]);
  assert.deepEqual(query(path, "SELECT companyId, interval, startAt, open, high, low, close, volume, volumeDaily, sentimentBasic7d, sentimentNews1d, sector FROM company_market_sentiment_data_table"), [updated]);
  saveCompanyMarketSentimentDataRows(path, []);
});

test("stores nothing when one row of the batch is invalid", () => {
  const path = newDatabase("rollback.sqlite");
  const invalid: Partial<CompanyMarketSentimentDataRow>[] = [
    { open: 0 }, { high: 8 }, { volume: -1 }, { volumeDaily: -1 }, { close: Infinity }, { startAt: "yesterday" },
    { sector: "unknown" as CompanyMarketSentimentDataRow["sector"] }, { sentimentBasic7d: 3 as CompanyMarketSentimentDataRow["sentimentBasic7d"] },
    { sentimentNews1d: -3 as CompanyMarketSentimentDataRow["sentimentNews1d"] }, { interval: "1d" as CompanyMarketSentimentDataRow["interval"] },
  ];
  for (const changes of invalid) {
    const bad = { ...row, startAt: "2026-12-10T15:30:00.000Z", ...changes };
    assert.throws(() => saveCompanyMarketSentimentDataRows(path, [row, bad]), JSON.stringify(changes));
  }
  assert.deepEqual(query(path, "SELECT * FROM company_market_sentiment_data_table"), []);
});

test("finds the gap: null for a new or incomplete company, the tail for a complete one, nothing without candles", () => {
  const path = newDatabase("gaps.sqlite");
  const candles = [hourly("2026-12-10T14:30:00.000Z"), hourly("2026-12-11T14:30:00.000Z"), hourly("2026-12-12T14:30:00.000Z")];
  saveMarketCandle(path, [...candles, { ...candles[0]!, companyId: "apple" }]);
  const ids = ["nvidia", "apple", "valeo"];

  assert.deepEqual(findCompanyMarketSentimentDataRowGaps(path, ids, 1), new Map([["nvidia", null], ["apple", null]]));

  // Every nvidia candle has a row: recompute from one day before the newest.
  saveCompanyMarketSentimentDataRows(path, buildCompanyMarketSentimentDataRows({
    company, candles, dailyCandles: [], sentimentsBasic7d: [], sentimentsNews1d: [],
  }));
  assert.deepEqual(findCompanyMarketSentimentDataRowGaps(path, ids, 1), new Map([
    ["nvidia", "2026-12-11T14:30:00.000Z"], ["apple", null],
  ]));

  // A new candle makes the counts differ, so the company is rebuilt.
  saveMarketCandle(path, [hourly("2026-12-10T15:30:00.000Z")]);
  assert.deepEqual(findCompanyMarketSentimentDataRowGaps(path, ["nvidia"], 1), new Map([["nvidia", null]]));
  assert.throws(() => findCompanyMarketSentimentDataRowGaps(path, ids, -1), RangeError);
});
