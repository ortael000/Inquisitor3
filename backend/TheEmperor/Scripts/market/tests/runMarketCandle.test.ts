// Tests the whole update with a fake Yahoo server and a temporary database.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import { findMarketCandleLastTime } from "../../../../Librarium/Communication/MarketCandle.ts";
import { COMPANIES } from "../../../../Shared/ValueList/Companies.ts";
import { updateMarketData } from "../updateMarketData.ts";

const folder = mkdtempSync(join(tmpdir(), "market-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const dayMs = 24 * 60 * 60 * 1000;
// A trading day safely in the past, so no candle counts as open.
const day = new Date(Date.now() - 10 * dayMs).toISOString().slice(0, 10);
const startSeconds = Date.parse(`${day}T10:00:00Z`) / 1000;
const companies = COMPANIES.filter(company => ["nvidia", "apple"].includes(company.companyId));

// Every symbol gets one candle, except the ones listed as failing.
function fakeYahoo(failingSymbols: string[] = []): URL[] {
  const calls: URL[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url);
    if (failingSymbols.includes(url.pathname.split("/").at(-1) ?? "")) throw new Error("network down");
    return Response.json({
      chart: {
        result: [{
          meta: {
            exchangeTimezoneName: "UTC",
            tradingPeriods: [[{ start: startSeconds, end: startSeconds + 3_600 }]],
          },
          timestamp: [startSeconds],
          indicators: { quote: [{ open: [10], high: [12], low: [9], close: [11], volume: [100] }] },
        }],
        error: null,
      },
    });
  });
  return calls;
}

async function run(databasePath: string, full = false): Promise<number> {
  mock.method(console, "log", () => {});
  mock.method(console, "error", () => {});
  try {
    return await updateMarketData({ databasePath, companies, full });
  } finally {
    mock.restoreAll();
  }
}

test("first load has no start; the next run starts 5 days before the last candle; full ignores it", async () => {
  const path = join(folder, "runs.sqlite");
  const oldest = () => Math.floor((Date.now() - 727 * dayMs) / 1000);
  const periodStarts = (calls: URL[]) => calls.map(url => Number(url.searchParams.get("period1")));

  let calls = fakeYahoo();
  assert.equal(await run(path), 0);
  assert.ok(periodStarts(calls).every(start => Math.abs(start - oldest()) < 60));
  assert.equal(findMarketCandleLastTime(path, "1h").size, 2);
  assert.equal(findMarketCandleLastTime(path, "1d").get("nvidia"), `${day}T00:00:00.000Z`);

  calls = fakeYahoo();
  assert.equal(await run(path), 0);
  // Calls are: 1h for both companies, then 1d for both.
  assert.deepEqual([...new Set(periodStarts(calls))],
    [startSeconds - 5 * 86_400, Date.parse(`${day}T00:00:00Z`) / 1000 - 5 * 86_400]);

  calls = fakeYahoo();
  assert.equal(await run(path, true), 0);
  assert.ok(periodStarts(calls).every(start => Math.abs(start - oldest()) < 60));
});

test("a failed fetch is counted and the other company is still saved", async () => {
  const path = join(folder, "fetch-failure.sqlite");
  fakeYahoo(["AAPL"]);
  assert.equal(await run(path), 2);
  assert.deepEqual([...findMarketCandleLastTime(path, "1h").keys()], ["nvidia"]);
});

test("a failed save for one company does not block the other", async () => {
  const path = join(folder, "save-failure.sqlite");
  fakeYahoo();
  assert.equal(await run(path), 0);
  // Make the database refuse any further write for Apple.
  const database = new DatabaseSync(path);
  database.exec(`CREATE TRIGGER refuse_apple BEFORE INSERT ON market_candle_table
    WHEN NEW.companyId = 'apple' BEGIN SELECT RAISE(ABORT, 'disk problem'); END`);
  database.exec("DELETE FROM market_candle_table");
  database.close();

  fakeYahoo();
  assert.equal(await run(path), 2);
  assert.deepEqual([...findMarketCandleLastTime(path, "1d").keys()], ["nvidia"]);
});

test("the command refuses bad options before any call and exits with code 1", () => {
  const script = fileURLToPath(new URL("../runMarketCandle.ts", import.meta.url));
  for (const [args, message] of [
    [["--full"], /--full requires --company/],
    [["--company", "nobody"], /Unknown company "nobody".*nvidia/],
  ] as const) {
    assert.throws(
      () => execFileSync(process.execPath, [script, ...args], { stdio: "pipe", env: { DATA_DIR: folder } }),
      (error: { status: number; stderr: Buffer }) => error.status === 1 && message.test(String(error.stderr)),
    );
  }
});
