// Tests finding the company-days to rate and saving their ratings, on temporary database files.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { CompanySentimentNewsResult } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import type { NewsItemNew } from "../../../Shared/types/news/NewsTypes.ts";
import type { NewCallLog } from "../../../Shared/types/workflows/CallLogTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { findCompanySentimentNewsPending, findCompanySentimentNewsResults, saveCompanySentimentNewsResult } from "../CompanySentimentNewsResult.ts";
import { saveCompanyNewsCollection } from "../NewsItem.ts";

const folder = mkdtempSync(join(tmpdir(), "daily-news-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const log: NewCallLog = {
  runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-it", ok: true,
  errorMessage: null, details: {},
};
const article = (name: string, publishedAt: string, companyIds: string[], collectedAt = "2026-12-16T10:00:00.000Z"): NewsItemNew => ({
  title: name, url: `https://example.com/${name}`, normalizedUrl: `https://example.com/${name}`, publishedAt,
  publishedPrecision: "minute", source: "Reuters", sourceType: "press", summaryEn: `Summary ${name}.`, language: "en",
  companyIds, sector: "nasdaq-it", queriedCompanyId: "nvidia", fullText: null, fetchStatus: "blocked",
  fetchError: "HTTP 403", collectedAt,
});
const rating = (companyId: string, day: string, articleCount: number, latestCollectedAt = "2026-12-16T10:00:00.000Z"): CompanySentimentNewsResult => ({
  companyId, sector: "nasdaq-it", day, sentiment: "optimistic", rationale: "Good news.", latestCollectedAt,
  latestPublishedAt: `${day}T09:00:00.000Z`, articleCount,
  provider: "deepseek", model: "deepseek-flash", runAt: "2026-12-17T08:00:00.000Z",
});

function query(path: string, sql: string): Record<string, unknown>[] {
  const database = new DatabaseSync(path);
  try {
    return database.prepare(sql).all().map(row => ({ ...row }));
  } finally {
    database.close();
  }
}

function newDatabase(name: string, items: NewsItemNew[]): string {
  const path = join(folder, `${name}.sqlite`);
  initializeLibrarium(path);
  saveCompanyNewsCollection(path, items, log);
  return path;
}

test("groups by company and UTC day, links every company, and orders by day then company", () => {
  const path = newDatabase("groups", [
    article("a", "2026-12-15T09:00:00.000Z", ["nvidia", "amd"]),
    article("b", "2026-12-15T23:59:59.000Z", ["nvidia"]),
    article("c", "2026-12-14T10:00:00.000Z", ["nvidia"]),
    article("today", "2026-12-17T01:00:00.000Z", ["nvidia"]),
  ]);
  const pending = findCompanySentimentNewsPending(path, "2026-12-17", { includeToday: false });
  assert.deepEqual(pending.map(({ day, companyId, articles }) => [day, companyId, articles.map(a => a.title)]), [
    ["2026-12-14", "nvidia", ["c"]],
    ["2026-12-15", "amd", ["a"]],
    ["2026-12-15", "nvidia", ["b", "a"]],
  ]);
  const first = pending[1].articles[0];
  assert.deepEqual(first.companyIds, ["amd", "nvidia"]);
  assert.equal(first.fetchStatus, "blocked");
  assert.equal(first.normalizedUrl, "https://example.com/a");
  assert.equal(first.publishedPrecision, "minute");
});

test("today is included by default, and includeToday false excludes it", () => {
  const path = newDatabase("today", [
    article("a", "2026-12-16T09:00:00.000Z", ["nvidia"]),
    article("today", "2026-12-17T01:00:00.000Z", ["nvidia"]),
  ]);
  assert.deepEqual(findCompanySentimentNewsPending(path, "2026-12-17").map(entry => entry.day), ["2026-12-16", "2026-12-17"]);
  assert.deepEqual(findCompanySentimentNewsPending(path, "2026-12-17", { includeToday: false }).map(entry => entry.day), ["2026-12-16"]);
  assert.deepEqual(findCompanySentimentNewsPending(path, "2026-12-17", { includeToday: true }).map(entry => entry.day),
    ["2026-12-16", "2026-12-17"]);
});

test("keeps only the most recent articles and checks its arguments", () => {
  const path = newDatabase("limit", [
    article("a", "2026-12-15T09:00:00.000Z", ["nvidia"]),
    article("b", "2026-12-15T10:00:00.000Z", ["nvidia"]),
    article("c", "2026-12-15T11:00:00.000Z", ["nvidia"]),
  ]);
  assert.deepEqual(findCompanySentimentNewsPending(path, "2026-12-17", { maxArticles: 2 })[0].articles.map(a => a.title), ["c", "b"]);
  assert.throws(() => findCompanySentimentNewsPending(path, "17/12/2026"), RangeError);
  assert.throws(() => findCompanySentimentNewsPending(path, "2026-12-17", { maxArticles: 0 }), RangeError);
});

test("skips a day whose latest collection time and article count are already rated, and redoes it otherwise", () => {
  const path = newDatabase("rerate", [
    article("a", "2026-12-15T09:00:00.000Z", ["nvidia"], "2026-12-16T10:00:00.000Z"),
    article("b", "2026-12-15T10:00:00.000Z", ["nvidia"], "2026-12-16T11:00:00.000Z"),
  ]);
  const todo = (): number => findCompanySentimentNewsPending(path, "2026-12-17").length;
  assert.equal(todo(), 1);
  saveCompanySentimentNewsResult(path, [rating("nvidia", "2026-12-15", 2, "2026-12-16T11:00:00.000Z")]);
  assert.equal(todo(), 0);

  // A new article collected later: new latest time and count.
  saveCompanyNewsCollection(path, [article("c", "2026-12-15T12:00:00.000Z", ["nvidia"], "2026-12-17T08:00:00.000Z")], log);
  assert.equal(todo(), 1);
  // Same latest time but another count, and the other way round, are both different pairs.
  saveCompanySentimentNewsResult(path, [rating("nvidia", "2026-12-15", 2, "2026-12-17T08:00:00.000Z")]);
  assert.equal(todo(), 1);
  saveCompanySentimentNewsResult(path, [rating("nvidia", "2026-12-15", 3, "2026-12-16T11:00:00.000Z")]);
  assert.equal(todo(), 1);
  saveCompanySentimentNewsResult(path, [rating("nvidia", "2026-12-15", 3, "2026-12-17T08:00:00.000Z")]);
  assert.equal(todo(), 0);
  // A cap keeps fewer articles: two give a pair already stored, one gives a new pair.
  assert.equal(findCompanySentimentNewsPending(path, "2026-12-17", { maxArticles: 2 }).length, 0);
  assert.equal(findCompanySentimentNewsPending(path, "2026-12-17", { maxArticles: 1 }).length, 1);
});

test("two ratings of the same day with different pairs coexist, and a duplicate pair is refused", () => {
  const path = newDatabase("save", []);
  saveCompanySentimentNewsResult(path, []);
  saveCompanySentimentNewsResult(path, [rating("nvidia", "2026-12-15", 2), rating("amd", "2026-12-15", 1)]);
  saveCompanySentimentNewsResult(path, [{ ...rating("nvidia", "2026-12-15", 5, "2026-12-16T12:00:00.000Z"), sentiment: "pessimistic" }]);
  assert.deepEqual(query(path, "SELECT companyId, sentiment, articleCount FROM company_sentiment_news_result_table ORDER BY companyId, articleCount"),
    [{ companyId: "amd", sentiment: "optimistic", articleCount: 1 },
      { companyId: "nvidia", sentiment: "optimistic", articleCount: 2 },
      { companyId: "nvidia", sentiment: "pessimistic", articleCount: 5 }]);
  assert.throws(() => saveCompanySentimentNewsResult(path, [rating("amd", "2026-12-14", 1), rating("amd", "2026-12-15", 1)]), /already exists/);
  assert.equal(query(path, "SELECT * FROM company_sentiment_news_result_table").length, 3);
});

test("finds the latest publication time of a saved rating", () => {
  const path = newDatabase("published", []);
  saveCompanySentimentNewsResult(path, [{ ...rating("nvidia", "2026-12-15", 2), latestPublishedAt: "2026-12-15T23:59:59.999Z" }]);
  assert.equal(findCompanySentimentNewsResults(path, { companyId: "nvidia" })[0]?.latestPublishedAt, "2026-12-15T23:59:59.999Z");
});

test("a bad rating stops the whole save", () => {
  const path = newDatabase("invalid", []);
  const good = rating("nvidia", "2026-12-15", 2);
  for (const bad of [{ ...good, day: "15/12/2026" }, { ...good, rationale: " " }, { ...good, model: " " },
    { ...good, articleCount: 0 }, { ...good, articleCount: 1.5 }, { ...good, runAt: "2026-12-17" },
    { ...good, latestCollectedAt: "2026-12-16" }, { ...good, latestCollectedAt: "2026-12-17T10:00:00.000Z" },
    { ...good, latestPublishedAt: "2026-12-15" }, { ...good, latestPublishedAt: "2026-12-17T08:00:00.001Z" }]) {
    assert.throws(() => saveCompanySentimentNewsResult(path, [rating("amd", "2026-12-15", 1), bad]), RangeError);
  }
  assert.deepEqual(query(path, "SELECT * FROM company_sentiment_news_result_table"), []);
});
