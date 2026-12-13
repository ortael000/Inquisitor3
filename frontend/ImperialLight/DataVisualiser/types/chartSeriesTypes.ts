// Defines the series that the market chart draws, built from global analysis rows.
import type { UTCTimestamp } from "lightweight-charts";

export interface CandlePointType {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}

/** A point without a value is a gap: the chart draws nothing at that time. */
export interface ValuePointType {
  time: UTCTimestamp;
  value?: number;
}

export interface ChartSeriesType {
  candles: CandlePointType[];
  dailyVolume: ValuePointType[];
  sentiment1d: ValuePointType[];
  sentiment3d: ValuePointType[];
  sentiment14d: ValuePointType[];
}
