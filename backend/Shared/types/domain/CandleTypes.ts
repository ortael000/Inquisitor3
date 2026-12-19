// Defines the shared price candle and the request used to fetch candles.
import type { Company } from "./CompanyTypes.ts";
import type { TableColumn, TableRow } from "./TableColumnTypes.ts";

/** The candle lengths Inquisitor collects, the single source for runtime checks and the CandleInterval type. */
export const CANDLE_INTERVALS = ["1h", "1d"] as const;

export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/** The candle columns, the single source for the Candle type and Librarium's table. */
export const MARKET_CANDLE_COLUMNS = {
  companyId: { type: "TEXT" },
  interval: { type: "TEXT", values: CANDLE_INTERVALS },
  /**
   * In Date.toISOString() format. For "1h" it is the real start of the candle. For "1d" it is a date label:
   * the trading date at the exchange, at 00:00:00.000Z.
   */
  startAt: { type: "TEXT" },
  /** Prices are greater than 0, and high is never below low. */
  open: { type: "REAL", greaterThan: 0 },
  high: { type: "REAL", greaterThan: 0 },
  low: { type: "REAL", greaterThan: 0 },
  close: { type: "REAL", greaterThan: 0 },
  /** Whole number of shares, 0 or more. */
  volume: { type: "INTEGER", atLeast: 0 },
} as const satisfies Record<string, TableColumn>;

/** Price and volume of one company over one interval. */
export type Candle = TableRow<typeof MARKET_CANDLE_COLUMNS>;

export interface CandleRequest {
  company: Company;
  interval: CandleInterval;
  /** UTC timestamp of the earliest candle wanted. Omit it to get as much history as possible. */
  from?: string;
}
