// Tests the sector sentiment script from its option to the stored results, with a fake DeepSeek and a temporary database.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { after, mock, test } from "node:test";
import { selectCompanyFromSector } from "../../../../Shared/Helpers/selectCompanyFromSector.ts";

const folder = mkdtempSync(join(tmpdir(), "sentiment-script-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));
process.env.DATA_DIR = folder;
process.env.DEEPSEEK_API_KEY = "test-key";

const companies = selectCompanyFromSector("semiconductors-hardware");

test("stores a result for each company of the sector, and logs a failed one", async () => {
  const errors: string[] = [];
  const argv = process.argv;
  process.argv = [argv[0], "script", "--sector", "semiconductors-hardware"];
  mock.method(console, "log", () => {});
  mock.method(console, "error", (message: string) => errors.push(message));
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    if (String(init.body).includes(companies[0].name)) return new Response("", { status: 400 });
    return Response.json({
      choices: [{
        finish_reason: "stop",
        message: {
          content: '{"sentiment":"neutral","sourceCount":1,"rationale":"Quiet. Steady."}',
          server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
        },
      }],
    });
  });
  try {
    await import("../runCompanySentimentBasic.ts");
    assert.equal(Number(process.exitCode ?? 0), 0);
  } finally {
    process.argv = argv;
    mock.restoreAll();
  }
  const database = new DatabaseSync(join(folder, "librarium.sqlite"));
  try {
    const rows = database.prepare("SELECT companyId, sector FROM company_sentiment_basic_result_table ORDER BY companyId").all()
      .map(row => ({ ...row }));
    assert.deepEqual(rows, companies.slice(1).map(({ companyId }) => companyId).sort()
      .map(companyId => ({ companyId, sector: "semiconductors-hardware" })));
  } finally {
    database.close();
  }
  assert.equal(errors.length, 1);
  assert.ok(errors[0].startsWith(`[semiconductors-hardware] ${companies[0].companyId}, 7-day window failed: `));
});
