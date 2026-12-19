// Tests the batch with a fake Yahoo server, so no network is used.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { CandleRequest } from "../../../Shared/types/domain/CandleTypes.ts";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { batchMarketCandle } from "../../index.ts";

const now = new Date("2026-12-12T12:00:00.000Z");
const seconds = (time: string): number => Date.parse(time) / 1000;

const request = (companyId: string, from?: string): CandleRequest => {
  const company = COMPANIES.find(entry => entry.companyId === companyId);
  assert.ok(company);
  return { company, interval: "1d", from };
};

// Replaces the network: every symbol gets one daily candle, except VOW3.DE which Yahoo "does not know".
function fakeYahoo(): URL[] {
  const calls: URL[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url);
    const body = url.pathname.endsWith("VOW3.DE")
      ? { chart: { result: null, error: { code: "Not Found", description: "No data found" } } }
      : {
        chart: {
          result: [{
            meta: { exchangeTimezoneName: "America/New_York" },
            timestamp: [seconds("2026-12-10T14:30:00Z")],
            indicators: { quote: [{ open: [10], high: [12], low: [9], close: [11], volume: [100] }] },
          }],
          error: null,
        },
      };
    return Response.json(body);
  });
  return calls;
}

test("an empty list returns nothing and calls nothing", async () => {
  const calls = fakeYahoo();
  assert.deepEqual(await batchMarketCandle([], now), { results: [], failures: [] });
  assert.equal(calls.length, 0);
  mock.restoreAll();
});

test("one failing company is reported and the others continue, in order", async () => {
  const calls = fakeYahoo();
  const { results, failures } = await batchMarketCandle(
    [request("nvidia"), request("volkswagen"), request("apple")], now);
  assert.deepEqual(results.map(candle => candle.companyId), ["nvidia", "apple"]);
  assert.deepEqual(failures.map(failure => failure.companyId), ["volkswagen"]);
  assert.match(failures[0]?.reason ?? "", /No data found/);
  assert.deepEqual(calls.map(url => url.pathname.split("/").at(-1)), ["NVDA", "VOW3.DE", "AAPL"]);
  mock.restoreAll();
});

test("asks for at most 727 days, or from the requested time", async () => {
  const calls = fakeYahoo();
  await batchMarketCandle([request("nvidia"), request("apple", "2026-12-01T00:00:00.000Z"),
    request("amazon", "2000-01-01T00:00:00.000Z")], now);
  const oldest = now.getTime() / 1000 - 727 * 24 * 60 * 60;
  assert.deepEqual(calls.map(url => Number(url.searchParams.get("period1"))),
    [oldest, seconds("2026-12-01T00:00:00Z"), oldest]);
  assert.ok(calls.every(url => url.searchParams.get("includePrePost") === "false"));
  mock.restoreAll();
});
