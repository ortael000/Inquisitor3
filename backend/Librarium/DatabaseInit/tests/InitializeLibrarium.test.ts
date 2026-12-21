// Tests the current tables, their column rules, refused versions, the migration step runner, and the version 15 migration.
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

test("a new file is version 15 and initializing again keeps its rows", () => {
  const path = join(folder, "fresh.sqlite");
  initializeLibrarium(path);
  insert(path, "news_item_table", news);
  insert(path, "news_item_company_table", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log_table", call);
  initializeLibrarium(path);
  assert.equal(version(path), 15);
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
  latestCollectedAt: "2026-12-16T09:00:00.000Z", latestPublishedAt: "2026-12-15T23:59:59.999Z", articleCount: 3,
  provider: "deepseek", model: "m", runAt: "2026-12-16T10:00:00.000Z",
};

test("the daily news sentiment rules reject a bad row", () => {
  const path = join(folder, "daily-rules.sqlite");
  initializeLibrarium(path);
  insert(path, "company_sentiment_news_result_table", daily);
  const bad: typeof daily[] = [
    { day: "2026-12-1" }, { day: "15-12-2026" }, { rationale: " " }, { articleCount: 0 }, { sentiment: "happy" },
    { sector: "banking" }, { model: " " }, { latestCollectedAt: "2026-12-16T10:00:00.001Z" }, { latestCollectedAt: null },
    { latestPublishedAt: "2026-12-16T10:00:00.001Z" }, { latestPublishedAt: null },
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
  for (const other of [2, 13, 16]) {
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
  initializeLibrarium(old, []);
  for (const path of [old, join(folder, "step-new.sqlite")]) {
    initializeLibrarium(path, steps);
    initializeLibrarium(path, steps);
    assert.equal(version(path), 15);
    assert.ok(tableNames(path).includes("step_table"));
  }
});

test("a failing migration step leaves the file at its version", () => {
  const path = join(folder, "step-failed.sqlite");
  initializeLibrarium(path, []);
  assert.throws(() => initializeLibrarium(path, ["CREATE TABLE step_table (id INTEGER)", "not sql"]));
  assert.equal(version(path), 14);
  assert.ok(!tableNames(path).includes("step_table"));
});

test("the version 15 migration adds latestPublishedAt to a version 14 file and fills it from the articles", () => {
  const path = join(folder, "migrate-15.sqlite");
  initializeLibrarium(path, []);
  assert.equal(version(path), 14);
  const article = (id: number, publishedAt: string, publishedPrecision: string, collectedAt: string, companyId = "nvidia"): void => {
    insert(path, "news_item_table", { ...news, id, normalizedUrl: `u${id}`, publishedAt, publishedPrecision, collectedAt });
    insert(path, "news_item_company_table", { newsId: id, companyId });
  };
  const v14 = (day: string, latestCollectedAt: string, runAt: string, companyId = "nvidia"): Record<string, string | number> => ({
    companyId, sector: "nasdaq-ai", day, sentiment: "optimistic", rationale: "R", latestCollectedAt, articleCount: 1,
    provider: "deepseek", model: "m", runAt,
  });
  // 15 December: a minute article, a date-only article (end of day), an article collected after the rating, one of another company.
  article(1, "2026-12-15T09:30:00.000Z", "minute", "2026-12-16T09:00:00.000Z");
  article(2, "2026-12-15T12:00:00.000Z", "day", "2026-12-16T09:00:00.000Z");
  article(3, "2026-12-15T20:00:00.000Z", "minute", "2026-12-18T09:00:00.000Z");
  article(4, "2026-12-15T22:00:00.000Z", "minute", "2026-12-16T09:00:00.000Z", "amd");
  // 14 December: a minute article only.
  article(5, "2026-12-14T08:00:00.000Z", "minute", "2026-12-14T09:00:00.000Z");
  // 17 December: a date-only article whose end of day is after the run.
  article(6, "2026-12-17T12:00:00.000Z", "day", "2026-12-17T09:00:00.000Z");
  const table = "company_sentiment_news_result_table";
  insert(path, table, v14("2026-12-15", "2026-12-16T09:00:00.000Z", "2026-12-16T10:00:00.000Z"));
  insert(path, table, v14("2026-12-15", "2026-12-18T09:00:00.000Z", "2026-12-18T10:00:00.000Z"));
  insert(path, table, v14("2026-12-14", "2026-12-14T09:00:00.000Z", "2026-12-14T10:00:00.000Z"));
  insert(path, table, v14("2026-12-17", "2026-12-17T09:00:00.000Z", "2026-12-17T10:00:00.000Z"));
  // No matching article: the end of its day, capped at the run.
  insert(path, table, v14("2026-12-10", "2026-12-10T09:00:00.000Z", "2026-12-10T10:00:00.000Z", "apple"));
  insert(path, table, v14("2026-12-09", "2026-12-09T09:00:00.000Z", "2026-12-10T10:00:00.000Z", "apple"));

  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 15);
  assert.deepEqual(
    run(path, db => db.prepare(`SELECT companyId, day, latestCollectedAt, latestPublishedAt FROM ${table} ORDER BY companyId, day, latestCollectedAt`)
      .all().map(row => ({ ...row }))),
    [
      { companyId: "apple", day: "2026-12-09", latestCollectedAt: "2026-12-09T09:00:00.000Z", latestPublishedAt: "2026-12-09T23:59:59.999Z" },
      { companyId: "apple", day: "2026-12-10", latestCollectedAt: "2026-12-10T09:00:00.000Z", latestPublishedAt: "2026-12-10T10:00:00.000Z" },
      { companyId: "nvidia", day: "2026-12-14", latestCollectedAt: "2026-12-14T09:00:00.000Z", latestPublishedAt: "2026-12-14T08:00:00.000Z" },
      { companyId: "nvidia", day: "2026-12-15", latestCollectedAt: "2026-12-16T09:00:00.000Z", latestPublishedAt: "2026-12-15T23:59:59.999Z" },
      { companyId: "nvidia", day: "2026-12-15", latestCollectedAt: "2026-12-18T09:00:00.000Z", latestPublishedAt: "2026-12-15T23:59:59.999Z" },
      { companyId: "nvidia", day: "2026-12-17", latestCollectedAt: "2026-12-17T09:00:00.000Z", latestPublishedAt: "2026-12-17T10:00:00.000Z" },
    ],
  );
  // The rebuilt table keeps its rules.
  assert.throws(() => insert(path, table, { ...v14("2026-12-20", "2026-12-20T09:00:00.000Z", "2026-12-20T10:00:00.000Z"),
    latestPublishedAt: "2026-12-21T00:00:00.000Z" }));
  assert.ok(!tableNames(path).includes("company_sentiment_news_result_table_old"));
});
