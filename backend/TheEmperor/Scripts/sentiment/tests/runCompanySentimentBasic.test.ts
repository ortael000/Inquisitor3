// Tests the sector sentiment script from its option to the stored results, with a fake DeepSeek and a temporary database.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { DatabaseSync } from "node:sqlite";
import { after, mock, test } from "node:test";
import { selectCompanyFromSector } from "../../../../Shared/Helpers/selectCompanyFromSector.ts";
import { SECTORS } from "../../../../Shared/ValueList/Sectors.ts";

const folder = mkdtempSync(join(tmpdir(), "sentiment-script-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));
process.env.DATA_DIR = folder;
process.env.DEEPSEEK_API_KEY = "test-key";

const companies = selectCompanyFromSector("semiconductors-hardware");

test("stores a result for each company of the sector, logs a failed one, and exits with code 1", async () => {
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
    assert.equal(Number(process.exitCode ?? 0), 1);
  } finally {
    process.argv = argv;
    process.exitCode = 0;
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
  const failureLines = errors.filter(line => line.startsWith(`[semiconductors-hardware] ${companies[0].companyId}, 7-day window failed: `));
  assert.equal(failureLines.length, 1);
  assert.equal(errors.at(-1), "1 sentiment calls failed or returned nothing usable.");
});

// A query makes Node load the script again, so it runs once per test.
async function runScript(
  query: string,
  args: string[],
  failEveryCall = false,
): Promise<{ fetchCount: number; errors: string[]; exitCode: number }> {
  const errors: string[] = [];
  const argv = process.argv;
  process.argv = [argv[0], "script", ...args];
  mock.method(console, "log", () => {});
  mock.method(console, "error", (...message: unknown[]) => errors.push(message.map(String).join(" ")));
  const fetchMock = mock.method(globalThis, "fetch", async () => failEveryCall ? new Response("", { status: 400 }) : Response.json({
    choices: [{
      finish_reason: "stop",
      message: {
        content: '{"sentiment":"neutral","sourceCount":1,"rationale":"Quiet. Steady."}',
        server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
      },
    }],
  }));
  try {
    const script = `../runCompanySentimentBasic.ts?${query}`;
    await import(script);
    return { fetchCount: fetchMock.mock.callCount(), errors, exitCode: Number(process.exitCode ?? 0) };
  } finally {
    process.argv = argv;
    process.exitCode = 0;
    mock.restoreAll();
  }
}

test("runs every sector with --all", async () => {
  const { fetchCount, errors, exitCode } = await runScript("all", ["--all"]);
  assert.equal(exitCode, 0);
  assert.deepEqual(errors, []);
  assert.equal(fetchCount, SECTORS.flatMap(sector => selectCompanyFromSector(sector)).length);
  const database = new DatabaseSync(join(folder, "librarium.sqlite"));
  try {
    const sectors = database.prepare("SELECT DISTINCT sector FROM company_sentiment_basic_result_table").all()
      .map(row => row.sector);
    assert.deepEqual(sectors.sort(), [...SECTORS].sort());
  } finally {
    database.close();
  }
});

test("exits with code 1 when every call fails, so that nothing is saved", async () => {
  const { errors, exitCode } = await runScript("every-call-fails", ["--sector", "nasdaq-it"], true);
  assert.equal(exitCode, 1);
  assert.equal(errors.at(-1), `${selectCompanyFromSector("nasdaq-it").length} sentiment calls failed or returned nothing usable.`);
});

test("rejects a missing, unknown or doubled choice before any call", async () => {
  const choices = [[], ["--sector", "banking"], ["--all", "--sector", "nasdaq-ai"]];
  for (const [index, args] of choices.entries()) {
    const { fetchCount, errors, exitCode } = await runScript(`rejected-${index}`, args);
    assert.equal(exitCode, 1);
    assert.equal(fetchCount, 0);
    assert.ok(errors[0].includes(SECTORS.join(", ")));
  }
});
