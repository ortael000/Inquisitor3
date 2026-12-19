// Verifies that a full result is split into halves and joined without losing or repeating rows.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CompanyMarketSentimentDataRow } from "../../../../../backend/Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import { collectRowsInSlices } from "../fetchCompanyMarketSentimentDataRows.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const START = Date.parse("2026-01-01T00:00:00.000Z");

function makeRow(startAt: string): CompanyMarketSentimentDataRow {
  return {
    companyId: "nvidia", interval: "1h", startAt, open: 1, high: 1, low: 1, close: 1, volume: 1,
    volumeDaily: null, sentimentBasic7d: null, sentimentNews1d: null, sector: "nasdaq-ai",
  };
}

/** One row per day, like a database that returns the newest rows first and cuts at limit. */
function makeSlicer(rowCount: number, limit: number) {
  const all = Array.from({ length: rowCount }, (_, index) => makeRow(new Date(START + index * DAY_MS).toISOString()));
  const calls: string[] = [];
  const fetchSlice = async (range: { from: string; to: string }): Promise<CompanyMarketSentimentDataRow[]> => {
    calls.push(`${range.from}..${range.to}`);
    return all.filter((row) => row.startAt >= range.from && row.startAt < range.to).reverse().slice(0, limit);
  };
  return { all, calls, fetchSlice };
}

const WHOLE_RANGE = { from: "2025-12-31T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" };

test("makes one request when the result is under the limit", async () => {
  const { all, calls, fetchSlice } = makeSlicer(7, 50);
  const rows = await collectRowsInSlices(fetchSlice, WHOLE_RANGE, 50);
  assert.equal(calls.length, 1);
  assert.equal(rows.length, all.length);
});

test("splits a full result and returns all 7 rows once, newest first", async () => {
  const { all, calls, fetchSlice } = makeSlicer(7, 3);
  const rows = await collectRowsInSlices(fetchSlice, WHOLE_RANGE, 3);
  assert.ok(calls.length > 1);
  assert.deepEqual(rows.map((row) => row.startAt), all.map((row) => row.startAt).reverse());
});

test("throws instead of looping when a one-hour slice is still full", async () => {
  const fetchSlice = async () => [makeRow("2026-01-01T00:00:00.000Z")];
  await assert.rejects(
    collectRowsInSlices(fetchSlice, { from: "2026-01-01T00:00:00.000Z", to: "2026-01-01T01:00:00.000Z" }, 1),
  );
});
