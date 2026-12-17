// Tests how candles, daily volume, and sentiment runs become global analysis rows, and how the gap is found.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { GlobalAnalysisRow } from "../../Shared/types/analysis-datasets/GlobalAnalysisRowTypes.ts";
import type { Sentiment, SentimentResult } from "../../Shared/types/analysis-results/SentimentResultTypes.ts";
import type { Candle } from "../../Shared/types/domain/CandleTypes.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { initializeLibrarium } from "../DatabaseInit/InitializeLibrarium.ts";
import { buildGlobalAnalysisRows, findGlobalAnalysisGaps, findGlobalAnalysisRows, saveGlobalAnalysisRows } from "./GlobalAnalysisRows.ts";
import { saveCandles } from "./MarketCandles.ts";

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

function run(runAt: string, sentiment: Sentiment, windowDays: number): SentimentResult {
  return {
    companyId: "nvidia", sector: "nasdaq-it", analysisType: "sentiment", promptId: "nasdaq-it.sentiment",
    provider: "deepseek", model: "deepseek-flash", runAt, windowDays, sentiment, sourceCount: 1, rationale: "Text.",
  };
}

const hours = (startHour: number, count: number): Candle[] =>
  Array.from({ length: count }, (_, index) => hourly(`2026-12-10T${String(startHour + index).padStart(2, "0")}:00:00.000Z`));

test("applies the earliest run inside a candle, otherwise the latest run before it", () => {
  // Runs at 07:30 and 10:30: candles 07, 08, 09 use the first, candle 10 uses the second.
  const rows = buildGlobalAnalysisRows({
    company, candles: hours(7, 5), dailyCandles: [], sentiments1d: [],
    sentiments3d: [run("2026-12-10T10:30:00.000Z", "optimistic", 3), run("2026-12-10T07:30:00.000Z", "pessimistic", 3)],
    sentiments14d: [],
  });
  assert.deepEqual(rows.map(row => row.sentiment3d), [-1, -1, -1, 1, 1]);
});

test("takes the earliest of two runs inside the same candle", () => {
  const rows = buildGlobalAnalysisRows({
    company, candles: hours(7, 2), dailyCandles: [], sentiments1d: [],
    sentiments3d: [run("2026-12-10T07:40:00.000Z", "very-optimistic", 3), run("2026-12-10T07:10:00.000Z", "neutral", 3)],
    sentiments14d: [],
  });
  // The next candle has no run inside it, so it takes the latest run before it.
  assert.deepEqual(rows.map(row => row.sentiment3d), [0, 2]);
});

test("keeps candles before the first run with null, and a run at the exact start applies to that candle", () => {
  const rows = buildGlobalAnalysisRows({
    company, candles: hours(7, 3), dailyCandles: [], sentiments1d: [],
    sentiments3d: [run("2026-12-10T08:00:00.000Z", "very-pessimistic", 3)], sentiments14d: [],
  });
  assert.deepEqual(rows.map(row => row.sentiment3d), [null, -2, -2]);
  assert.deepEqual(rows.map(row => row.sentiment14d), [null, null, null]);
});

test("keeps all three sentiment columns independent", () => {
  const [row] = buildGlobalAnalysisRows({
    company, candles: hours(7, 1), dailyCandles: [],
    sentiments1d: [run("2026-12-10T07:15:00.000Z", "very-pessimistic", 1)],
    sentiments3d: [run("2026-12-10T06:00:00.000Z", "optimistic", 3)],
    sentiments14d: [run("2026-12-09T06:00:00.000Z", "pessimistic", 14)],
  });
  assert.deepEqual([row?.sentiment1d, row?.sentiment3d, row?.sentiment14d], [-2, 1, -1]);
});

test("joins the daily volume by the trading date at the exchange, or null", () => {
  const rows = buildGlobalAnalysisRows({
    company,
    // 02:00Z is still 09 Dec evening in New York; 14:30Z is 10 Dec.
    candles: [hourly("2026-12-10T02:00:00.000Z"), hourly("2026-12-10T14:30:00.000Z"), hourly("2026-12-11T14:30:00.000Z")],
    dailyCandles: [daily("2026-12-09", 900), daily("2026-12-10", 1_000)],
    sentiments1d: [], sentiments3d: [], sentiments14d: [],
  });
  assert.deepEqual(rows.map(row => row.dailyVolume), [900, 1_000, null]);
});

test("copies the candle fields and the company's sector, oldest first", () => {
  const rows = buildGlobalAnalysisRows({
    company, candles: [hourly("2026-12-10T15:00:00.000Z", 5), hourly("2026-12-10T14:00:00.000Z", 7)],
    dailyCandles: [], sentiments1d: [], sentiments3d: [], sentiments14d: [],
  });
  assert.deepEqual(rows[0], {
    companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:00:00.000Z", open: 10, high: 12, low: 9, close: 11,
    volume: 7, dailyVolume: null, sentiment1d: null, sentiment3d: null, sentiment14d: null, sector: "nasdaq-it",
  });
  assert.equal(rows[1]?.volume, 5);
});

test("refuses candles of another company or interval", () => {
  const input = { company, dailyCandles: [], sentiments1d: [], sentiments3d: [], sentiments14d: [] };
  assert.throws(() => buildGlobalAnalysisRows({ ...input, candles: [{ ...hourly("2026-12-10T14:00:00.000Z"), companyId: "apple" }] }), RangeError);
  assert.throws(() => buildGlobalAnalysisRows({ ...input, candles: [daily("2026-12-10", 1)] }), RangeError);
  assert.throws(() => buildGlobalAnalysisRows({ ...input, candles: [], dailyCandles: [hourly("2026-12-10T14:00:00.000Z")] }), RangeError);
});

// Removes what versions 8 and 9 added, to build an older file.
function dropNewsTables(path: string): void {
  for (const table of ["news_item_companies","news_items","call_log"]) query(path, `DROP TABLE ${table}`);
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

const row: GlobalAnalysisRow = {
  companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:30:00.000Z", open: 10, high: 12, low: 9, close: 11,
  volume: 100, dailyVolume: 1_000, sentiment1d: null, sentiment3d: 1, sentiment14d: -1, sector: "nasdaq-it",
};

test("upgrades versions 5 and 6 with a nullable 1-day score and keeps the stored rows", () => {
  for (const version of [5, 6]) {
    const path = newDatabase(`version-${version}.sqlite`);
    saveGlobalAnalysisRows(path, [row]);
    query(path, "ALTER TABLE global_analysis_rows DROP COLUMN sentiment1d");
    if (version === 5) query(path, "ALTER TABLE global_analysis_rows RENAME TO analysis_rows");
    dropNewsTables(path);
    query(path, `PRAGMA user_version = ${version}`);

    initializeLibrarium(path);
    initializeLibrarium(path);

    assert.deepEqual(query(path, "PRAGMA user_version"), [{ user_version: 9 }]);
    assert.deepEqual(query(path, "SELECT name FROM sqlite_schema WHERE name = 'analysis_rows'"), []);
    assert.deepEqual(findGlobalAnalysisRows(path, { latest: true }).map(stored => ({ ...stored })), [row]);
  }
});

test("stores rows and reads them back, overwriting a row with the same key", () => {
  const path = newDatabase("save.sqlite");
  saveGlobalAnalysisRows(path, [row]);
  saveGlobalAnalysisRows(path, [row]);
  const updated = { ...row, close: 11.5, sentiment1d: 2, sentiment14d: -2 } as const;
  saveGlobalAnalysisRows(path, [updated]);
  assert.deepEqual(query(path, "SELECT * FROM global_analysis_rows"), [updated]);
  saveGlobalAnalysisRows(path, []);
});

test("stores nothing when one row of the batch is invalid", () => {
  const path = newDatabase("rollback.sqlite");
  const invalid: Partial<GlobalAnalysisRow>[] = [
    { open: 0 }, { high: 8 }, { volume: -1 }, { dailyVolume: -1 }, { close: Infinity }, { startAt: "yesterday" },
    { sector: "unknown" as GlobalAnalysisRow["sector"] }, { sentiment3d: 3 as GlobalAnalysisRow["sentiment3d"] },
    { sentiment1d: 3 as GlobalAnalysisRow["sentiment1d"] }, { interval: "1d" as GlobalAnalysisRow["interval"] },
  ];
  for (const changes of invalid) {
    const bad = { ...row, startAt: "2026-12-10T15:30:00.000Z", ...changes };
    assert.throws(() => saveGlobalAnalysisRows(path, [row, bad]), JSON.stringify(changes));
  }
  assert.deepEqual(query(path, "SELECT * FROM global_analysis_rows"), []);
});

test("finds the gap: null for a new or incomplete company, the tail for a complete one, nothing without candles", () => {
  const path = newDatabase("gaps.sqlite");
  const candles = [hourly("2026-12-10T14:30:00.000Z"), hourly("2026-12-11T14:30:00.000Z"), hourly("2026-12-12T14:30:00.000Z")];
  saveCandles(path, [...candles, { ...candles[0]!, companyId: "apple" }]);
  const ids = ["nvidia", "apple", "valeo"];

  assert.deepEqual(findGlobalAnalysisGaps(path, ids, 1), new Map([["nvidia", null], ["apple", null]]));

  // Every nvidia candle has a row: recompute from one day before the newest.
  saveGlobalAnalysisRows(path, buildGlobalAnalysisRows({
    company, candles, dailyCandles: [], sentiments1d: [], sentiments3d: [], sentiments14d: [],
  }));
  assert.deepEqual(findGlobalAnalysisGaps(path, ids, 1), new Map([
    ["nvidia", "2026-12-11T14:30:00.000Z"], ["apple", null],
  ]));

  // A new candle makes the counts differ, so the company is rebuilt.
  saveCandles(path, [hourly("2026-12-10T15:30:00.000Z")]);
  assert.deepEqual(findGlobalAnalysisGaps(path, ["nvidia"], 1), new Map([["nvidia", null]]));
  assert.throws(() => findGlobalAnalysisGaps(path, ids, -1), RangeError);
});
