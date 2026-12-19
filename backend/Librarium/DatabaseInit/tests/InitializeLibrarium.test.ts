// Tests the version 13 tables, their column rules, and upgrades that keep stored rows.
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
  runAt: "2026-12-16T10:00:00.000Z", callType: "news", companyId: "nvidia", sector: null, ok: 1,
  errorMessage: null, details: "{}",
};

function insert(path: string, table: string, row: Record<string, string | number | null>): void {
  const names = Object.keys(row);
  run(path, db => db.prepare(`INSERT INTO ${table} (${names.join()}) VALUES (${names.map(() => "?").join()})`)
    .run(...Object.values(row)));
}

test("a new file is version 13 and initializing again keeps its rows", () => {
  const path = join(folder, "fresh.sqlite");
  initializeLibrarium(path);
  insert(path, "news_items", news);
  insert(path, "news_item_companies", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log", call);
  initializeLibrarium(path);
  assert.equal(version(path), 13);
  for (const table of ["news_items", "news_item_companies", "call_log"]) assert.equal(count(path, table), 1);
});

test("versions 7 and 2 upgrade to 13 and keep their rows", () => {
  for (const old of [7, 2]) {
    const path = join(folder, `version-${old}.sqlite`);
    initializeLibrarium(path);
    run(path, db => {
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
    assert.equal(version(path), 13);
    assert.equal(count(path, "sentiment_results"), 1);
    assert.equal(count(path, "news_items"), 0);
    assert.equal(count(path, "market_candles"), 0);
  }
});

test("each column rule rejects a bad row", () => {
  const path = join(folder, "rules.sqlite");
  initializeLibrarium(path);
  insert(path, "news_items", news);
  const badNews: typeof news[] = [
    { title: " " }, { source: "" }, { summaryEn: " " }, { sourceType: "rumour" }, { sector: "banking" },
    { fetchStatus: "lost" }, { collectedAt: null }, { publishedPrecision: "hour" }, { publishedPrecision: null },
  ];
  for (const change of badNews) {
    assert.throws(() => insert(path, "news_items", { ...news, normalizedUrl: "other", ...change }),
      JSON.stringify(change));
  }
  assert.throws(() => insert(path, "news_items", news), /UNIQUE/);
  assert.throws(() => insert(path, "news_item_companies", { newsId: 99, companyId: "nvidia" }), /FOREIGN KEY/);
  const badCalls: typeof call[] = [
    { callType: "other" }, { ok: 2 }, { companyId: null }, { sector: "banking" }, { details: "[]" }, { details: "x" },
  ];
  for (const change of badCalls) {
    assert.throws(() => insert(path, "call_log", { ...call, ...change }), JSON.stringify(change));
  }
});

test("a version 8 file gains the precision and turns its dates into noon UTC, once", () => {
  const path = join(folder, "version-8.sqlite");
  initializeLibrarium(path);
  insert(path, "news_items", { ...news, publishedAt: "2026-12-15" });
  insert(path, "news_item_companies", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log", call);
  run(path, db => db.exec("DROP TABLE daily_news_sentiment; ALTER TABLE news_items DROP COLUMN publishedPrecision; PRAGMA user_version = 8"));
  run(path, useOldDataTable);
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 13);
  const row = run(path, db => db.prepare("SELECT title, publishedAt, publishedPrecision FROM news_items").get());
  assert.deepEqual({ ...row }, { title: "T", publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" });
  assert.equal(count(path, "news_item_companies"), 1);
  assert.equal(count(path, "call_log"), 1);
  assert.throws(() => insert(path, "news_items", { ...news, normalizedUrl: "x", publishedPrecision: "hour" }), /CHECK/);
});

const daily: Record<string, string | number | null> = {
  companyId: "nvidia", sector: "nasdaq-ai", day: "2026-12-15", sentiment: "optimistic", rationale: "Strong news.",
  latestCollectedAt: "2026-12-16T09:00:00.000Z", articleCount: 3, provider: "deepseek", model: "m",
  runAt: "2026-12-16T10:00:00.000Z",
};

test("a fresh file has the daily news sentiment table", () => {
  const path = join(folder, "daily-fresh.sqlite");
  initializeLibrarium(path);
  insert(path, "daily_news_sentiment", daily);
  assert.equal(count(path, "daily_news_sentiment"), 1);
});

test("a version 9 file keeps its rows and gains the daily news sentiment table", () => {
  const path = join(folder, "version-9.sqlite");
  initializeLibrarium(path);
  insert(path, "news_items", news);
  insert(path, "call_log", call);
  run(path, db => db.exec("DROP TABLE daily_news_sentiment; PRAGMA user_version = 9"));
  run(path, useOldDataTable);
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 13);
  assert.equal(count(path, "news_items"), 1);
  assert.equal(count(path, "call_log"), 1);
  assert.equal(count(path, "daily_news_sentiment"), 0);
});

test("the daily news sentiment rules reject a bad row", () => {
  const path = join(folder, "daily-rules.sqlite");
  initializeLibrarium(path);
  insert(path, "daily_news_sentiment", daily);
  const bad: typeof daily[] = [
    { day: "2026-12-1" }, { day: "15-12-2026" }, { rationale: " " }, { articleCount: 0 }, { sentiment: "happy" },
    { sector: "banking" }, { model: " " }, { latestCollectedAt: "2026-12-16T10:00:00.001Z" }, { latestCollectedAt: null },
  ];
  for (const change of bad) {
    assert.throws(() => insert(path, "daily_news_sentiment", { ...daily, companyId: "other", ...change }),
      JSON.stringify(change));
  }
  assert.throws(() => insert(path, "daily_news_sentiment", daily), /UNIQUE|PRIMARY/);
  // The same day with another latest collection time or count is another row.
  insert(path, "daily_news_sentiment", { ...daily, latestCollectedAt: "2026-12-16T09:30:00.000Z" });
  insert(path, "daily_news_sentiment", { ...daily, articleCount: 4 });
  assert.equal(count(path, "daily_news_sentiment"), 3);
});

test("a version 10 file gets an empty new daily news sentiment table and keeps its other rows", () => {
  const path = join(folder, "version-10.sqlite");
  initializeLibrarium(path);
  insert(path, "news_items", news);
  insert(path, "news_item_companies", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log", call);
  run(path, db => {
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
  assert.equal(version(path), 13);
  assert.equal(count(path, "daily_news_sentiment"), 0);
  const columns = run(path, db => db.prepare("PRAGMA table_info(daily_news_sentiment)").all().map(column => column.name));
  assert.ok(columns.includes("latestCollectedAt"));
  for (const table of ["news_items", "news_item_companies", "call_log"]) assert.equal(count(path, table), 1);
  insert(path, "daily_news_sentiment", daily);
  assert.equal(count(path, "daily_news_sentiment"), 1);
});

test("versions 5, 11, and 12 replace the old data table with an empty new one and keep every other row", () => {
  for (const old of [5, 11, 12]) {
    const path = join(folder, `data-table-${old}.sqlite`);
    initializeLibrarium(path);
    insert(path, "news_items", news);
    insert(path, "news_item_companies", { newsId: 1, companyId: "nvidia" });
    insert(path, "call_log", call);
    insert(path, "daily_news_sentiment", daily);
    run(path, db => {
      useOldDataTable(db, old === 5 ? "analysis_rows" : "global_analysis_rows");
      if (old === 5) db.exec("DROP TABLE news_item_companies; DROP TABLE news_items; DROP TABLE call_log; DROP TABLE daily_news_sentiment");
      db.exec(`PRAGMA user_version = ${old}`);
    });
    initializeLibrarium(path);
    initializeLibrarium(path);
    assert.equal(version(path), 13);
    const names = tableNames(path);
    assert.ok(names.includes("company_market_sentiment_data_table"));
    assert.ok(!names.includes("global_analysis_rows") && !names.includes("analysis_rows"));
    assert.equal(count(path, "company_market_sentiment_data_table"), 0);
    if (old === 5) continue;
    for (const table of ["news_items", "news_item_companies", "call_log", "daily_news_sentiment"]) assert.equal(count(path, table), 1);
  }
});
