// Tests the version 14 tables, their column rules, and upgrades that keep stored rows.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { initializeLibrarium } from "../InitializeLibrarium.ts";

const folder = mkdtempSync(join(tmpdir(), "schema-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

function run<T>(path: string, work: (database: DatabaseSync) => T): T {
  const database = new DatabaseSync(path);
  try {
    return work(database);
  } finally {
    database.close();
  }
}

const version = (path: string): unknown => run(path, db => db.prepare("PRAGMA user_version").get()?.user_version);
const count = (path: string, table: string): unknown =>
  run(path, db => db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n);

// Gives a current file the table names and stored values that version 13 had.
function toVersion13(database: DatabaseSync): void {
  database.exec(`
    ALTER TABLE company_sentiment_news_result_table RENAME TO daily_news_sentiment;
    ALTER TABLE news_item_table RENAME TO news_items;
    ALTER TABLE news_item_company_table RENAME TO news_item_companies;
    ALTER TABLE market_candle_table RENAME TO market_candles;
    CREATE TABLE sentiment_results (
      companyId TEXT NOT NULL, sector TEXT NOT NULL, analysisType TEXT NOT NULL CHECK (analysisType = 'sentiment'),
      promptId TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, runAt TEXT NOT NULL,
      windowDays INTEGER NOT NULL, sentiment TEXT NOT NULL, sourceCount INTEGER NOT NULL, rationale TEXT NOT NULL,
      PRIMARY KEY (companyId, sector, analysisType, provider, runAt, windowDays)) STRICT;
    INSERT INTO sentiment_results SELECT companyId, sector, 'sentiment', promptId, provider, model, runAt, windowDays,
      sentiment, sourceCount, rationale FROM company_sentiment_basic_result_table;
    DROP TABLE company_sentiment_basic_result_table;
    CREATE INDEX sentiment_results_runAt ON sentiment_results (runAt);
    CREATE TABLE call_log (
      id INTEGER PRIMARY KEY, runAt TEXT NOT NULL, callType TEXT NOT NULL CHECK (callType IN ('sentiment', 'news')),
      companyId TEXT, sector TEXT, ok INTEGER NOT NULL, errorMessage TEXT, details TEXT NOT NULL) STRICT;
    INSERT INTO call_log SELECT id, runAt, CASE callType WHEN 'company-news-collection' THEN 'news' ELSE 'sentiment' END,
      companyId, sector, ok, errorMessage, details FROM call_log_table;
    DROP TABLE call_log_table;
    CREATE INDEX call_log_callType_runAt ON call_log (callType, runAt);
    PRAGMA user_version = 13;
  `);
}

// Gives a current file the data table that versions 5 to 12 had, under the name it had then.
function useOldDataTable(database: DatabaseSync, name = "global_analysis_rows"): void {
  database.exec(`DROP TABLE company_market_sentiment_data_table;
    CREATE TABLE ${name} (companyId TEXT NOT NULL, startAt TEXT NOT NULL, sentiment14d INTEGER);
    INSERT INTO ${name} VALUES ('nvidia', '2026-12-10T14:30:00.000Z', 2)`);
}

const tableNames = (path: string): unknown[] =>
  run(path, db => db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all().map(table => table.name));

const news: Record<string, string | number | null> = {
  title: "T", url: "u", normalizedUrl: "u", publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day", source: "S", sourceType: "press",
  summaryEn: "E", language: "en", sector: "nasdaq-ai", queriedCompanyId: null, fullText: null,
  fetchStatus: "direct", fetchError: null, collectedAt: "2026-12-16T10:00:00.000Z",
};
const call: Record<string, string | number | null> = {
  runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: null, ok: 1,
  errorMessage: null, details: "{}",
};

function insert(path: string, table: string, row: Record<string, string | number | null>): void {
  const names = Object.keys(row);
  run(path, db => db.prepare(`INSERT INTO ${table} (${names.join()}) VALUES (${names.map(() => "?").join()})`)
    .run(...Object.values(row)));
}

test("a new file is version 14 and initializing again keeps its rows", () => {
  const path = join(folder, "fresh.sqlite");
  initializeLibrarium(path);
  insert(path, "news_item_table", news);
  insert(path, "news_item_company_table", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log_table", call);
  initializeLibrarium(path);
  assert.equal(version(path), 14);
  for (const table of ["news_item_table", "news_item_company_table", "call_log_table"]) assert.equal(count(path, table), 1);
});

test("versions 7 and 2 upgrade to 14 and keep their rows", () => {
  for (const old of [7, 2]) {
    const path = join(folder, `version-${old}.sqlite`);
    initializeLibrarium(path);
    run(path, db => {
      toVersion13(db);
      db.exec("DROP TABLE daily_news_sentiment; DROP TABLE news_item_companies; DROP TABLE news_items; DROP TABLE call_log");
      if (old !== 2) useOldDataTable(db);
      db.exec(`INSERT INTO sentiment_results VALUES ('nvidia', 'nasdaq-it', 'sentiment', 'nasdaq-it.sentiment',
        'deepseek', 'm', '2026-12-10T10:00:00.000Z', 3, 'neutral', 1, 'Nothing new.')`);
      if (old === 2) {
        db.exec("DROP TABLE company_market_sentiment_data_table; DROP TABLE market_candles; DROP INDEX sentiment_results_runAt");
      }
      db.exec(`PRAGMA user_version = ${old}`);
    });
    initializeLibrarium(path);
    assert.equal(version(path), 14);
    assert.equal(count(path, "company_sentiment_basic_result_table"), 1);
    assert.equal(count(path, "news_item_table"), 0);
    assert.equal(count(path, "market_candle_table"), 0);
  }
});

test("each column rule rejects a bad row", () => {
  const path = join(folder, "rules.sqlite");
  initializeLibrarium(path);
  insert(path, "news_item_table", news);
  const badNews: typeof news[] = [
    { title: " " }, { source: "" }, { summaryEn: " " }, { sourceType: "rumour" }, { sector: "banking" },
    { fetchStatus: "lost" }, { collectedAt: null }, { publishedPrecision: "hour" }, { publishedPrecision: null },
  ];
  for (const change of badNews) {
    assert.throws(() => insert(path, "news_item_table", { ...news, normalizedUrl: "other", ...change }),
      JSON.stringify(change));
  }
  assert.throws(() => insert(path, "news_item_table", news), /UNIQUE/);
  assert.throws(() => insert(path, "news_item_company_table", { newsId: 99, companyId: "nvidia" }), /FOREIGN KEY/);
  const badCalls: typeof call[] = [
    { callType: "other" }, { ok: 2 }, { companyId: null }, { sector: "banking" }, { details: "[]" }, { details: "x" },
  ];
  for (const change of badCalls) {
    assert.throws(() => insert(path, "call_log_table", { ...call, ...change }), JSON.stringify(change));
  }
});

test("a version 8 file gains the precision and turns its dates into noon UTC, once", () => {
  const path = join(folder, "version-8.sqlite");
  initializeLibrarium(path);
  insert(path, "news_item_table", { ...news, publishedAt: "2026-12-15" });
  insert(path, "news_item_company_table", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log_table", call);
  run(path, toVersion13);
  run(path, db => db.exec("DROP TABLE daily_news_sentiment; ALTER TABLE news_items DROP COLUMN publishedPrecision; PRAGMA user_version = 8"));
  run(path, useOldDataTable);
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 14);
  const row = run(path, db => db.prepare("SELECT title, publishedAt, publishedPrecision FROM news_item_table").get());
  assert.deepEqual({ ...row }, { title: "T", publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" });
  assert.equal(count(path, "news_item_company_table"), 1);
  assert.equal(count(path, "call_log_table"), 1);
  assert.throws(() => insert(path, "news_item_table", { ...news, normalizedUrl: "x", publishedPrecision: "hour" }), /CHECK/);
});

const daily: Record<string, string | number | null> = {
  companyId: "nvidia", sector: "nasdaq-ai", day: "2026-12-15", sentiment: "optimistic", rationale: "Strong news.",
  latestCollectedAt: "2026-12-16T09:00:00.000Z", articleCount: 3, provider: "deepseek", model: "m",
  runAt: "2026-12-16T10:00:00.000Z",
};

test("a fresh file has the daily news sentiment table", () => {
  const path = join(folder, "daily-fresh.sqlite");
  initializeLibrarium(path);
  insert(path, "company_sentiment_news_result_table", daily);
  assert.equal(count(path, "company_sentiment_news_result_table"), 1);
});

test("a version 9 file keeps its rows and gains the daily news sentiment table", () => {
  const path = join(folder, "version-9.sqlite");
  initializeLibrarium(path);
  insert(path, "news_item_table", news);
  insert(path, "call_log_table", call);
  run(path, toVersion13);
  run(path, db => db.exec("DROP TABLE daily_news_sentiment; PRAGMA user_version = 9"));
  run(path, useOldDataTable);
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 14);
  assert.equal(count(path, "news_item_table"), 1);
  assert.equal(count(path, "call_log_table"), 1);
  assert.equal(count(path, "company_sentiment_news_result_table"), 0);
});

test("the daily news sentiment rules reject a bad row", () => {
  const path = join(folder, "daily-rules.sqlite");
  initializeLibrarium(path);
  insert(path, "company_sentiment_news_result_table", daily);
  const bad: typeof daily[] = [
    { day: "2026-12-1" }, { day: "15-12-2026" }, { rationale: " " }, { articleCount: 0 }, { sentiment: "happy" },
    { sector: "banking" }, { model: " " }, { latestCollectedAt: "2026-12-16T10:00:00.001Z" }, { latestCollectedAt: null },
  ];
  for (const change of bad) {
    assert.throws(() => insert(path, "company_sentiment_news_result_table", { ...daily, companyId: "other", ...change }),
      JSON.stringify(change));
  }
  assert.throws(() => insert(path, "company_sentiment_news_result_table", daily), /UNIQUE|PRIMARY/);
  // The same day with another latest collection time or count is another row.
  insert(path, "company_sentiment_news_result_table", { ...daily, latestCollectedAt: "2026-12-16T09:30:00.000Z" });
  insert(path, "company_sentiment_news_result_table", { ...daily, articleCount: 4 });
  assert.equal(count(path, "company_sentiment_news_result_table"), 3);
});

test("a version 10 file gets an empty new daily news sentiment table and keeps its other rows", () => {
  const path = join(folder, "version-10.sqlite");
  initializeLibrarium(path);
  insert(path, "news_item_table", news);
  insert(path, "news_item_company_table", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log_table", call);
  run(path, db => {
      toVersion13(db);
    db.exec("DROP TABLE daily_news_sentiment");
    db.exec(`CREATE TABLE daily_news_sentiment (
      companyId TEXT NOT NULL, sector TEXT NOT NULL, day TEXT NOT NULL, sentiment TEXT NOT NULL, rationale TEXT NOT NULL,
      articleCount INTEGER NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, runAt TEXT NOT NULL,
      PRIMARY KEY (companyId, day)) STRICT, WITHOUT ROWID`);
    db.exec(`INSERT INTO daily_news_sentiment VALUES ('nvidia', 'nasdaq-ai', '2026-12-15', 'neutral', 'Old.', 3, 'deepseek', 'm',
      '2026-12-16T10:00:00.000Z')`);
    useOldDataTable(db);
    db.exec("PRAGMA user_version = 10");
  });
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 14);
  assert.equal(count(path, "company_sentiment_news_result_table"), 0);
  const columns = run(path, db => db.prepare("PRAGMA table_info(company_sentiment_news_result_table)").all().map(column => column.name));
  assert.ok(columns.includes("latestCollectedAt"));
  for (const table of ["news_item_table", "news_item_company_table", "call_log_table"]) assert.equal(count(path, table), 1);
  insert(path, "company_sentiment_news_result_table", daily);
  assert.equal(count(path, "company_sentiment_news_result_table"), 1);
});

test("versions 5, 11, and 12 replace the old data table with an empty new one and keep every other row", () => {
  for (const old of [5, 11, 12]) {
    const path = join(folder, `data-table-${old}.sqlite`);
    initializeLibrarium(path);
    insert(path, "news_item_table", news);
    insert(path, "news_item_company_table", { newsId: 1, companyId: "nvidia" });
    insert(path, "call_log_table", call);
    insert(path, "company_sentiment_news_result_table", daily);
    run(path, db => {
      toVersion13(db);
      useOldDataTable(db, old === 5 ? "analysis_rows" : "global_analysis_rows");
      if (old === 5) db.exec("DROP TABLE news_item_companies; DROP TABLE news_items; DROP TABLE call_log; DROP TABLE daily_news_sentiment");
      db.exec(`PRAGMA user_version = ${old}`);
    });
    initializeLibrarium(path);
    initializeLibrarium(path);
    assert.equal(version(path), 14);
    const names = tableNames(path);
    assert.ok(names.includes("company_market_sentiment_data_table"));
    assert.ok(!names.includes("global_analysis_rows") && !names.includes("analysis_rows"));
    assert.equal(count(path, "company_market_sentiment_data_table"), 0);
    if (old === 5) continue;
    for (const table of ["news_item_table", "news_item_company_table", "call_log_table", "company_sentiment_news_result_table"]) assert.equal(count(path, table), 1);
  }
});

test("version 13 upgrades to 14: new names, the same rows, and the mapped values", () => {
  const path = join(folder, "version-13.sqlite");
  initializeLibrarium(path);
  run(path, db => {
    toVersion13(db);
    db.exec(`INSERT INTO sentiment_results VALUES ('nvidia', 'nasdaq-it', 'sentiment', 'nasdaq-it.sentiment',
      'deepseek', 'm', '2026-12-10T10:00:00.000Z', 3, 'neutral', 1, 'Nothing new.')`);
    db.exec(`INSERT INTO call_log (runAt, callType, companyId, sector, ok, errorMessage, details) VALUES
      ('2026-12-16T10:00:00.000Z', 'news', 'nvidia', NULL, 1, NULL, '{}'),
      ('2026-12-16T11:00:00.000Z', 'sentiment', 'nvidia', NULL, 1, NULL, '{}')`);
  });
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 14);
  assert.deepEqual(tableNames(path), [
    "call_log_table", "company_market_sentiment_data_table", "company_sentiment_basic_result_table",
    "company_sentiment_news_result_table", "market_candle_table", "news_item_company_table", "news_item_table",
  ]);
  const values = (sql: string): unknown[] => run(path, db => db.prepare(sql).all().map(row => row.value));
  assert.deepEqual(values("SELECT callType AS value FROM call_log_table ORDER BY id"),
    ["company-news-collection", "company-sentiment-basic"]);
  assert.deepEqual(values("SELECT analysisType AS value FROM company_sentiment_basic_result_table"), ["company-sentiment-basic"]);
  assert.deepEqual(values("SELECT promptId AS value FROM company_sentiment_basic_result_table"), ["nasdaq-it.sentiment"]);
  assert.deepEqual(values("SELECT name AS value FROM sqlite_schema WHERE type = 'index' AND sql IS NOT NULL ORDER BY name"),
    ["call_log_table_callType_runAt", "company_sentiment_basic_result_runAt"]);
});
