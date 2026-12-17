// Tests the version 8 tables, their column rules, and upgrades that keep stored rows.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { initializeLibrarium } from "./InitializeLibrarium.ts";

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

test("a new file is version 9 and initializing again keeps its rows", () => {
  const path = join(folder, "fresh.sqlite");
  initializeLibrarium(path);
  insert(path, "news_items", news);
  insert(path, "news_item_companies", { newsId: 1, companyId: "nvidia" });
  insert(path, "call_log", call);
  initializeLibrarium(path);
  assert.equal(version(path), 9);
  for (const table of ["news_items", "news_item_companies", "call_log"]) assert.equal(count(path, table), 1);
});

test("versions 7 and 2 upgrade to 9 and keep their rows", () => {
  for (const old of [7, 2]) {
    const path = join(folder, `version-${old}.sqlite`);
    initializeLibrarium(path);
    run(path, db => {
      db.exec("DROP TABLE news_item_companies; DROP TABLE news_items; DROP TABLE call_log");
      db.exec(`INSERT INTO sentiment_results VALUES ('nvidia', 'nasdaq-it', 'sentiment', 'nasdaq-it.sentiment',
        'deepseek', 'm', '2026-12-10T10:00:00.000Z', 3, 'neutral', 1, 'Nothing new.')`);
      if (old === 2) {
        db.exec("DROP TABLE global_analysis_rows; DROP TABLE market_candles; DROP INDEX sentiment_results_runAt");
      }
      db.exec(`PRAGMA user_version = ${old}`);
    });
    initializeLibrarium(path);
    assert.equal(version(path), 9);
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
  run(path, db => db.exec("ALTER TABLE news_items DROP COLUMN publishedPrecision; PRAGMA user_version = 8"));
  initializeLibrarium(path);
  initializeLibrarium(path);
  assert.equal(version(path), 9);
  const row = run(path, db => db.prepare("SELECT title, publishedAt, publishedPrecision FROM news_items").get());
  assert.deepEqual({ ...row }, { title: "T", publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" });
  assert.equal(count(path, "news_item_companies"), 1);
  assert.equal(count(path, "call_log"), 1);
  assert.throws(() => insert(path, "news_items", { ...news, normalizedUrl: "x", publishedPrecision: "hour" }), /CHECK/);
});
