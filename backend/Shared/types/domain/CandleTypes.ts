// Defines the shared price candle and the request used to fetch candles.
import type { Company } from "./CompanyTypes.ts";

/** The candle lengths Inquisitor collects, the single source for runtime checks and the CandleInterval type. */
export const CANDLE_INTERVALS = ["1h", "1d"] as const;

export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/** Price and volume of one company over one interval. */
export interface Candle {
  companyId: string;
  interval: CandleInterval;
  /**
   * In Date.toISOString() format. For "1h" it is the real start of the candle. For "1d" it is a date label:
   * the trading date at the exchange, at 00:00:00.000Z.
   */
  startAt: string;
  /** Prices are greater than 0, and high is never below low. */
  open: number;
  high: number;
  low: number;
  close: number;
  /** Whole number of shares, 0 or more. */
  volume: number;
}

export interface CandleRequest {
  company: Company;
  interval: CandleInterval;
  /** UTC timestamp of the earliest candle wanted. Omit it to get as much history as possible. */
  from?: string;
}
