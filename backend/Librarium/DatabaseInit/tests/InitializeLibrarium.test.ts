// Tests the version 14 tables, their column rules, refused versions, and the migration step runner.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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

test("a new file has the seven tables and the two indexes", () => {
  const path = join(folder, "tables.sqlite");
  initializeLibrarium(path);
  assert.deepEqual(tableNames(path), [
    "call_log_table", "company_market_sentiment_data_table", "company_sentiment_basic_result_table",
    "company_sentiment_news_result_table", "market_candle_table", "news_item_company_table", "news_item_table",
  ]);
  const indexes = run(path, db => db.prepare("SELECT name FROM sqlite_schema WHERE type = 'index' AND sql IS NOT NULL ORDER BY name")
    .all().map(index => index.name));
  assert.deepEqual(indexes, ["call_log_table_callType_runAt", "company_sentiment_basic_result_runAt"]);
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

const daily: Record<string, string | number | null> = {
  companyId: "nvidia", sector: "nasdaq-ai", day: "2026-12-15", sentiment: "optimistic", rationale: "Strong news.",
  latestCollectedAt: "2026-12-16T09:00:00.000Z", articleCount: 3, provider: "deepseek", model: "m",
  runAt: "2026-12-16T10:00:00.000Z",
};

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

function assertRefused(path: string, fileVersion: number): void {
  const before = readFileSync(path);
  assert.throws(() => initializeLibrarium(path), { message: `Unsupported Librarium schema version: ${fileVersion}` });
  assert.deepEqual(readFileSync(path), before);
}

test("an older or newer version is refused and the file is left unchanged", () => {
  for (const other of [2, 13, 15]) {
    const path = join(folder, `refused-${other}.sqlite`);
    run(path, db => db.exec(`CREATE TABLE kept (id INTEGER); PRAGMA user_version = ${other}`));
    assertRefused(path, other);
  }
});

test("a version 0 file that already has tables is refused", () => {
  const path = join(folder, "unknown.sqlite");
  run(path, db => db.exec("CREATE TABLE kept (id INTEGER)"));
  assertRefused(path, 0);
});

test("a migration step moves a version 14 file to 15 once, and a new file too", () => {
  const steps = ["CREATE TABLE step_table (id INTEGER)"];
  const old = join(folder, "step-old.sqlite");
  initializeLibrarium(old);
  for (const path of [old, join(folder, "step-new.sqlite")]) {
    initializeLibrarium(path, steps);
    initializeLibrarium(path, steps);
    assert.equal(version(path), 15);
    assert.ok(tableNames(path).includes("step_table"));
  }
});

test("a failing migration step leaves the file at its version", () => {
  const path = join(folder, "step-failed.sqlite");
  initializeLibrarium(path);
  assert.throws(() => initializeLibrarium(path, ["CREATE TABLE step_table (id INTEGER)", "not sql"]));
  assert.equal(version(path), 14);
  assert.ok(!tableNames(path).includes("step_table"));
});
