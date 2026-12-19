// Tests the text cleanup script on a temporary database: listing writes nothing and applying is repeatable.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { after, mock, test } from "node:test";
import { saveCompanyNewsCollection } from "../../../../Librarium/Communication/NewsItem.ts";
import { initializeLibrarium } from "../../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import type { NewsItemNew } from "../../../../Shared/types/news/NewsTypes.ts";

const folder = mkdtempSync(join(tmpdir(), "news-clean-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));
process.env.DATA_DIR = folder;
const path = join(folder, "librarium.sqlite");

const paragraph = "Nvidia opened a new research centre in Toulouse on Monday, the company announced in a statement.";
const article = Array.from({ length: 10 }, () => paragraph).join("\n");
function item(name: string, fullText: string | null): NewsItemNew {
  return {
    title: "Nvidia opens a centre", url: `https://example.com/${name}`, normalizedUrl: `https://example.com/${name}`,
    publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day", source: "Reuters", sourceType: "press",
    summaryEn: "Nvidia opened a research centre in Toulouse.", language: "en", companyIds: ["nvidia"],
    sector: "nasdaq-it", queriedCompanyId: "nvidia", fullText, fetchStatus: fullText ? "direct" : "blocked",
    fetchError: fullText ? null : "HTTP 403", collectedAt: "2026-12-16T10:00:00.000Z",
  };
}

function rows(): Record<string, unknown>[] {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return database.prepare("SELECT fullText, fetchStatus, fetchError FROM news_item_table ORDER BY id").all()
      .map(row => ({ ...row }));
  } finally {
    database.close();
  }
}

let runs = 0;
async function run(args: string[]): Promise<string[]> {
  const argv = process.argv;
  process.argv = [argv[0], "script", ...args];
  const lines: string[] = [];
  mock.method(console, "log", (line: string) => { lines.push(line); });
  try {
    await import(`../cleanStoredNewsTexts.ts?run=${++runs}`);
    return lines;
  } finally {
    process.argv = argv;
    mock.restoreAll();
  }
}

test("lists without writing, applies once, and changes nothing on a second run", async () => {
  initializeLibrarium(path);
  saveCompanyNewsCollection(path, [
    item("good", article), item("banner", `Accept all cookies\n${article}`), item("short", paragraph), item("none", null),
  ], {
    runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-it", ok: true,
    errorMessage: null, details: {},
  });
  const before = rows();
  const file = readFileSync(path);

  const listed = await run([]);
  assert.match(listed.join("\n"), /1 kept, 1 cleaned, 1 rejected/);
  assert.match(listed.join("\n"), /short \| \d+ \| rejected: too short without title/);
  assert.deepEqual(rows(), before);
  assert.deepEqual(readFileSync(path), file);

  await run(["--apply"]);
  const applied = rows();
  assert.deepEqual(applied, [
    before[0],
    { fullText: article, fetchStatus: "direct", fetchError: null },
    { fullText: null, fetchStatus: "error", fetchError: "invalid text: too short without title" },
    before[3],
  ]);
  assert.match((await run(["--apply"])).join("\n"), /0 cleaned, 0 rejected[\s\S]*Applied: 0 rows/);
  assert.deepEqual(rows(), applied);
});
