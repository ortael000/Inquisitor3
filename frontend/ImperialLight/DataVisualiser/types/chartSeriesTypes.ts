// Defines the series that the market chart draws, built from company market sentiment data rows.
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
  volumeDaily: ValuePointType[];
  sentimentBasic7d: ValuePointType[];
  sentimentNews1d: ValuePointType[];
}
