// Tests the daily news sentiment script from its options to the stored ratings, with a fake DeepSeek and a temporary database.
import assert from "node:assert/strict";
import fsPromises from "node:fs/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { after, mock, test } from "node:test";
import { saveCompanyNewsCollection } from "../../../../Librarium/Communication/NewsItem.ts";
import { initializeLibrarium } from "../../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import type { NewsItemNew } from "../../../../Shared/types/news/NewsTypes.ts";

const folder = mkdtempSync(join(tmpdir(), "daily-news-script-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));
process.env.DATA_DIR = folder;
process.env.DEEPSEEK_API_KEY = "test-key";
const databasePath = join(folder, "librarium.sqlite");

const article = (name: string, publishedAt: string, companyIds: string[]): NewsItemNew => ({
  title: name, url: `https://example.com/${name}`, normalizedUrl: `https://example.com/${name}`, publishedAt,
  publishedPrecision: "minute", source: "Reuters", sourceType: "press", summaryEn: `Summary ${name}.`, language: "en",
  companyIds, sector: "nasdaq-it", queriedCompanyId: "nvidia", fullText: null, fetchStatus: "direct", fetchError: null,
  collectedAt: "2020-01-05T00:00:00.000Z",
});
initializeLibrarium(databasePath);
saveCompanyNewsCollection(databasePath, [
  article("a", "2020-01-01T10:00:00.000Z", ["nvidia", "amd"]),
  article("b", "2020-01-02T10:00:00.000Z", ["nvidia"]),
  article("c", "2020-01-03T10:00:00.000Z", ["unknown-company"]),
], { runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-it", ok: true, errorMessage: null, details: {} });

const originalReadFile = fsPromises.readFile;
let runs = 0;
// The script runs when imported, so each run imports a fresh copy.
async function run(args: string[], deepSeekStatus = 200, errors: string[] = []): Promise<number> {
  const argv = process.argv;
  process.argv = [argv[0], "script", ...args];
  mock.method(console, "log", () => {});
  mock.method(console, "error", (message: string) => errors.push(message));
  mock.method(fsPromises, "readFile", async (path: unknown, ...rest: unknown[]) =>
    String(path).endsWith("nasdaq-it.dailynews.md")
      ? "---\nsector: nasdaq-it\nanalysisType: dailynews\n---\nSector prompt body."
      : (originalReadFile as (...args: unknown[]) => Promise<unknown>)(path, ...rest));
  syncBuiltinESMExports();
  mock.method(globalThis, "fetch", async () => deepSeekStatus !== 200
    ? new Response("", { status: deepSeekStatus })
    : Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"score":2,"rationale":"Strong. Clear."}' } }] }));
  try {
    await import(`../runCompanySentimentNews.ts?run=${++runs}`);
    return Number(process.exitCode ?? 0);
  } finally {
    process.argv = argv;
    process.exitCode = 0;
    mock.restoreAll();
    syncBuiltinESMExports();
  }
}

function ratings(): Record<string, unknown>[] {
  const database = new DatabaseSync(databasePath);
  try {
    return database.prepare("SELECT companyId, day, sentiment, articleCount FROM company_sentiment_news_result_table ORDER BY day, companyId")
      .all().map(row => ({ ...row }));
  } finally {
    database.close();
  }
}

test("a bad --maxCompanyDays stops before any call", async () => {
  for (const value of ["0", "-1", "1.5", "abc"]) assert.equal(await run(["--maxCompanyDays", value]), 1, value);
  assert.deepEqual(ratings(), []);
});

test("rates at most maxCompanyDays pending company-days, then the rest, skipping unknown companies", async () => {
  assert.equal(await run(["--maxCompanyDays", "1"]), 0);
  assert.deepEqual(ratings(), [{ companyId: "amd", day: "2020-01-01", sentiment: "very-optimistic", articleCount: 1 }]);
  assert.equal(await run([]), 0);
  assert.deepEqual(ratings().map(row => [row.companyId, row.day]),
    [["amd", "2020-01-01"], ["nvidia", "2020-01-01"], ["nvidia", "2020-01-02"]]);
  // Nothing is pending any more.
  assert.equal(await run([]), 0);
  assert.equal(ratings().length, 3);
});

test("today's articles are rated by default, and not with --excludeToday", async () => {
  const now = new Date().toISOString();
  saveCompanyNewsCollection(databasePath, [article("today", now, ["nvidia"])],
    { runAt: "2020-01-05T00:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-it", ok: true, errorMessage: null, details: {} });
  const today = now.slice(0, 10);
  assert.equal(await run(["--excludeToday"]), 0);
  assert.equal(ratings().some(row => row.day === today), false);
  assert.equal(await run([]), 0);
  assert.equal(ratings().some(row => row.day === today), true);
  const stored = ratings().length;
  // Nothing new since: the same pair is not rated again.
  assert.equal(await run([]), 0);
  assert.equal(ratings().length, stored);
});

test("a failed company-day is logged, not stored, and gives exit code 1", async () => {
  saveCompanyNewsCollection(databasePath, [article("late", "2020-01-04T10:00:00.000Z", ["nvidia"])],
    { runAt: "2020-01-06T00:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-it", ok: true, errorMessage: null, details: {} });
  const stored = ratings().length;
  const errors: string[] = [];
  assert.equal(await run([], 400, errors), 1);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^nvidia, 2020-01-04 failed: /);
  assert.equal(ratings().length, stored);
});
