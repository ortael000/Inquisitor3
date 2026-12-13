// Turns global analysis rows into the ascending series that the market chart draws.
import type { GlobalAnalysisRow } from "../../../../backend/Shared/types/analysis-datasets/GlobalAnalysisRowTypes.ts";
import type { ChartSeriesType, ValuePointType } from "../types/chartSeriesTypes.ts";
import type { UTCTimestamp } from "lightweight-charts";

function toValuePoint(time: UTCTimestamp, value: number | null): ValuePointType {
  return value === null ? { time } : { time, value };
}

/** The API sends newest first and the chart needs oldest first with unique times, so rows are sorted and repeated times are dropped. A null stays a gap, never 0. */
export default function toChartSeries(rows: GlobalAnalysisRow[]): ChartSeriesType {
  const sorted = [...rows]
    .map((row) => ({ row, time: Math.floor(Date.parse(row.startAt) / 1000) as UTCTimestamp }))
    .sort((a, b) => a.time - b.time)
    .filter((item, index, list) => index === 0 || item.time !== list[index - 1].time);

  return {
    candles: sorted.map(({ row, time }) => ({ time, open: row.open, high: row.high, low: row.low, close: row.close })),
    dailyVolume: sorted.map(({ row, time }) => toValuePoint(time, row.dailyVolume)),
    sentiment1d: sorted.map(({ row, time }) => toValuePoint(time, row.sentiment1d)),
    sentiment3d: sorted.map(({ row, time }) => toValuePoint(time, row.sentiment3d)),
    sentiment14d: sorted.map(({ row, time }) => toValuePoint(time, row.sentiment14d)),
  };
}
