// Tests that a column description gives the expected SQL table.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { COMPANY_MARKET_SENTIMENT_DATA_COLUMNS } from "../../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import { COMPANY_SENTIMENT_BASIC_RESULT_COLUMNS } from "../../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import { COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { NEWS_ITEM_COLUMNS } from "../../../Shared/types/news/NewsTypes.ts";
import { CALL_LOG_COLUMNS } from "../../../Shared/types/workflows/CallLogTypes.ts";
import { initializeLibrarium } from "../InitializeLibrarium.ts";
import { MARKET_CANDLE_COLUMNS } from "../../../Shared/types/domain/CandleTypes.ts";
import { buildTable } from "../buildTable.ts";

const rules = { checks: ["high >= low"], primaryKey: ["companyId", "interval", "startAt"], withoutRowid: true };

test("the candle description gives the expected table and enforces its rules", () => {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(buildTable("market_candle_table", MARKET_CANDLE_COLUMNS, rules));
    const columns = database.prepare("PRAGMA table_info(market_candle_table)").all()
      .map(({ name, type, notnull, pk }) => `${name} ${type} ${notnull} ${pk}`);
    assert.deepEqual(columns, [
      "companyId TEXT 1 1", "interval TEXT 1 2", "startAt TEXT 1 3", "open REAL 1 0", "high REAL 1 0",
      "low REAL 1 0", "close REAL 1 0", "volume INTEGER 1 0",
    ]);
    const insert = database.prepare("INSERT INTO market_candle_table VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    const good = ["nvidia", "1h", "2026-12-10T14:30:00.000Z", 10, 12, 9, 11, 0];
    insert.run(...good);
    const bad: [number, string | number | null][] = [
      [1, "5m"], [3, 0], [4, 8], [5, 0], [6, 0], [7, -1], [0, null],
    ];
    for (const [position, value] of bad) {
      const row = good.map((old, index) => index === position ? value : index === 2 ? "other" : old);
      assert.throws(() => insert.run(...row), /constraint/, `${position}: ${value}`);
    }
  } finally {
    database.close();
  }
});

const tables = {
  market_candle_table: [MARKET_CANDLE_COLUMNS, {
    companyId: "nvidia", interval: "1d", startAt: "2026-12-10T00:00:00.000Z", open: 10.5, high: 12, low: 9, close: 11, volume: 5,
  }],
  company_market_sentiment_data_table: [COMPANY_MARKET_SENTIMENT_DATA_COLUMNS, {
    companyId: "nvidia", interval: "1h", startAt: "2026-12-10T14:30:00.000Z", open: 10, high: 12, low: 9, close: 11, volume: 5,
    volumeDaily: null, sentimentBasic7d: -2, sentimentNews1d: null, sector: "nasdaq-ai",
  }],
  news_item_table: [NEWS_ITEM_COLUMNS, {
    id: 1, title: "T", url: "u", normalizedUrl: "u", publishedAt: "2026-12-15T12:00:00.000Z", source: "S", sourceType: "press",
    summaryEn: "E", language: "en", sector: "nasdaq-ai", queriedCompanyId: null, fullText: null, fetchStatus: "direct",
    fetchError: null, collectedAt: "2026-12-16T10:00:00.000Z", publishedPrecision: "minute",
  }],
  call_log_table: [CALL_LOG_COLUMNS, {
    id: 1, runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: null, sector: "nasdaq-ai",
    ok: 0, errorMessage: "failed", details: "{}",
  }],
  company_sentiment_basic_result_table: [COMPANY_SENTIMENT_BASIC_RESULT_COLUMNS, {
    companyId: "nvidia", sector: "nasdaq-it", analysisType: "company-sentiment-basic", promptId: "p", provider: "d",
    model: "m", runAt: "2026-12-10T10:00:00.000Z", windowDays: 7, sentiment: "neutral", sourceCount: 0, rationale: "R",
  }],
  company_sentiment_news_result_table: [COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS, {
    companyId: "nvidia", sector: "nasdaq-ai", day: "2026-12-15", sentiment: "optimistic", rationale: "R",
    latestCollectedAt: "2026-12-16T09:00:00.000Z", latestPublishedAt: "2026-12-15T23:59:59.999Z", articleCount: 1,
    provider: "d", model: "m", runAt: "2026-12-16T10:00:00.000Z",
  }],
} as const;

test("every table has the described columns in order, and a row is read back unchanged", () => {
  const folder = mkdtempSync(join(tmpdir(), "table-test-"));
  const path = join(folder, "librarium.sqlite");
  initializeLibrarium(path);
  const database = new DatabaseSync(path);
  try {
    for (const [table, [columns, row]] of Object.entries(tables)) {
      const names = database.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name);
      assert.deepEqual(names, Object.keys(columns), table);
      database.prepare(`INSERT INTO ${table} (${names.join()}) VALUES (${names.map(() => "?").join()})`)
        .run(...Object.values(row));
      assert.deepEqual({ ...database.prepare(`SELECT * FROM ${table}`).get() }, row, table);
    }
  } finally {
    database.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
