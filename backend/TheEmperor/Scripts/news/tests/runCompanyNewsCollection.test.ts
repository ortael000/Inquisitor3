// Tests the news script from its options to the stored rows, with a fake DeepSeek and a temporary database.
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { after, mock, test } from "node:test";
import { COMPANIES } from "../../../../Shared/ValueList/Companies.ts";

const folder = mkdtempSync(join(tmpdir(), "news-script-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));
process.env.DATA_DIR = folder;
process.env.DEEPSEEK_API_KEY = "test-key";

const today = new Date().toISOString().slice(0, 10);
const item = {
  title: "Title", url: "https://example.com/a", publishedAt: today, source: "Reuters", sourceType: "press",
  summaryEn: "Summary.", language: "en", companyIds: [], sector: "nasdaq-it",
};

let runs = 0;
// The script runs when imported, so each run imports a fresh copy.
async function run(args: string[], deepSeekStatus = 200, failingCompany?: string): Promise<number> {
  const argv = process.argv;
  process.argv = [argv[0], "script", ...args];
  mock.method(console, "log", () => {});
  mock.method(console, "error", () => {});
  mock.method(dns, "lookup", async () => [{ address: "93.184.216.34", family: 4 }]);
  mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    if (input !== "https://api.deepseek.com/chat/completions") return new Response("", { status: 404 });
    if (failingCompany && String(init?.body).includes(`Target company: ${failingCompany}`)) {
      return new Response("", { status: 400 });
    }
    if (deepSeekStatus !== 200) return new Response("", { status: deepSeekStatus });
    return Response.json({
      choices: [{
        finish_reason: "stop",
        message: {
          content: JSON.stringify({ items: [item] }),
          server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
        },
      }],
    });
  });
  try {
    await import(`../runCompanyNewsCollection.ts?run=${++runs}`);
    return Number(process.exitCode ?? 0);
  } finally {
    process.argv = argv;
    process.exitCode = 0;
    mock.restoreAll();
  }
}

function query(sql: string): Record<string, unknown>[] {
  const database = new DatabaseSync(join(folder, "librarium.sqlite"));
  try {
    return database.prepare(sql).all().map(row => ({ ...row }));
  } finally {
    database.close();
  }
}

test("stores the items, counts duplicates on the second run, and logs each company", async () => {
  assert.equal(await run(["--company", "nvidia"]), 0);
  assert.equal(await run(["--company", "nvidia"]), 0);
  assert.equal(query("SELECT * FROM news_item_table").length, 1);
  const logs = query("SELECT companyId, sector, ok, details FROM call_log_table ORDER BY id");
  const details = logs.map(log => JSON.parse(String(log.details)) as Record<string, unknown>);
  assert.deepEqual(details.map(entry => [entry.insertedCount, entry.duplicateCount]), [[1, 0], [0, 1]]);
  assert.deepEqual([logs[0].companyId, logs[0].sector, logs[0].ok], ["nvidia", "nasdaq-it", 1]);
  const threeDaysAgo = new Date(Date.parse(today) - 2 * 86_400_000).toISOString().slice(0, 10);
  assert.deepEqual([details[0].dateFrom, details[0].dateTo], [threeDaysAgo, today]);
});

test("a failed company is logged and gives exit code 1", async () => {
  assert.equal(await run(["--company", "amd"], 400), 1);
  assert.deepEqual(query("SELECT ok FROM call_log_table WHERE companyId = 'amd'"), [{ ok: 0 }]);
});

test("bad options stop before any call", async () => {
  const before = query("SELECT * FROM call_log_table").length;
  for (const args of [["--company", "nobody"], ["--sector", "banking"], ["--company", "amd", "--sector", "nasdaq-it"],
    ["--from", "2026-12-16", "--to", "2026-12-14"]]) {
    assert.equal(await run(args), 1, args.join(" "));
  }
  assert.equal(query("SELECT * FROM call_log_table").length, before);
});

test("in a sector run, a failed company does not keep the others from being saved", async () => {
  const sector = COMPANIES.filter(company => company.sector === "nasdaq-ai");
  const before = query("SELECT * FROM call_log_table").length;
  assert.equal(await run(["--sector", "nasdaq-ai"], 200, sector[0].name), 1);
  const logs = query(`SELECT companyId, ok FROM call_log_table WHERE id > ${before}`);
  assert.equal(logs.length, sector.length);
  assert.deepEqual(logs.filter(log => !log.ok).map(log => log.companyId), [sector[0].companyId]);
});
