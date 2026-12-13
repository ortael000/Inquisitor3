// Verifies that rows become ascending series with gaps for missing values.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { GlobalAnalysisRow } from "../../../../backend/Shared/types/analysis-datasets/GlobalAnalysisRowTypes.ts";
import toChartSeries from "./toChartSeries.ts";

function makeRow(startAt: string, overrides: Partial<GlobalAnalysisRow> = {}): GlobalAnalysisRow {
  return {
    companyId: "nvidia", interval: "1h", startAt, open: 10, high: 12, low: 9, close: 11, volume: 100,
    dailyVolume: 700, sentiment1d: 1, sentiment3d: null, sentiment14d: -2, sector: "nasdaq-ai", ...overrides,
  };
}

test("sorts newest-first rows into ascending UTC seconds", () => {
  const series = toChartSeries([makeRow("2026-01-01T15:00:00.000Z"), makeRow("2026-01-01T14:00:00.000Z")]);
  assert.deepEqual(series.candles.map((candle) => candle.time), [1767276000, 1767279600]);
});

test("keeps null as a gap and keeps score 0 as a value", () => {
  const series = toChartSeries([makeRow("2026-01-01T14:00:00.000Z", { sentiment1d: 0, dailyVolume: null })]);
  assert.deepEqual(series.sentiment1d, [{ time: 1767276000, value: 0 }]);
  assert.deepEqual(series.sentiment3d, [{ time: 1767276000 }]);
  assert.deepEqual(series.dailyVolume, [{ time: 1767276000 }]);
});

test("drops a repeated candle time and handles no rows", () => {
  assert.equal(toChartSeries([makeRow("2026-01-01T14:00:00.000Z"), makeRow("2026-01-01T14:00:00.000Z")]).candles.length, 1);
  assert.deepEqual(toChartSeries([]).candles, []);
});
