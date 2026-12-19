// Tests saving news items and company links on temporary database files.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { NewsItemNew } from "../../../Shared/types/news/NewsTypes.ts";
import type { NewCallLog } from "../../../Shared/types/workflows/CallLogTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { saveCompanyNewsCollection } from "../NewsItem.ts";

const folder = mkdtempSync(join(tmpdir(), "news-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const item: NewsItemNew = {
  title: "Title", url: "https://example.com/a", normalizedUrl: "https://example.com/a", publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day",
  source: "Reuters", sourceType: "press", summaryEn: "Summary.", language: "en", companyIds: ["nvidia"],
  sector: "nasdaq-ai", queriedCompanyId: "nvidia", fullText: null, fetchStatus: "blocked", fetchError: "HTTP 403",
  collectedAt: "2026-12-16T10:00:00.000Z",
};

function query(path: string, sql: string): Record<string, unknown>[] {
  const database = new DatabaseSync(path);
  try {
    return database.prepare(sql).all().map(row => ({ ...row }));
  } finally {
    database.close();
  }
}

const log: NewCallLog = {
  runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-it", ok: true,
  errorMessage: null, details: { duplicateCount: 1, insertedCount: 0 },
};

test("a rerun stores no article twice, adds missing company links, and logs again", () => {
  const path = join(folder, "links.sqlite");
  initializeLibrarium(path);
  assert.deepEqual(saveCompanyNewsCollection(path, [item], log), { insertedCount: 1, duplicateCount: 0 });
  assert.deepEqual(saveCompanyNewsCollection(path, [{ ...item, title: "Other", companyIds: ["nvidia", "amd"] }], log),
    { insertedCount: 0, duplicateCount: 1 });
  assert.deepEqual(query(path, "SELECT title, fetchStatus, fullText FROM news_item_table"),
    [{ title: "Title", fetchStatus: "blocked", fullText: null }]);
  assert.deepEqual(query(path, "SELECT companyId FROM news_item_company_table ORDER BY companyId"),
    [{ companyId: "amd" }, { companyId: "nvidia" }]);
  assert.deepEqual(query(path, "SELECT details FROM call_log_table ORDER BY id").map(row => JSON.parse(String(row.details))),
    [{ duplicateCount: 1, insertedCount: 1 }, { duplicateCount: 2, insertedCount: 0 }]);
});

test("writes items, links, and log entry together or not at all", () => {
  const path = join(folder, "rollback.sqlite");
  initializeLibrarium(path);
  const bad = { ...item, normalizedUrl: "https://example.com/b", title: " " };
  assert.throws(() => saveCompanyNewsCollection(path, [item, bad], log));
  assert.throws(() => saveCompanyNewsCollection(path, [item], { ...log, companyId: null, sector: null }));
  for (const table of ["news_item_table", "news_item_company_table", "call_log_table"]) {
    assert.deepEqual(query(path, `SELECT * FROM ${table}`), [], table);
  }
});
