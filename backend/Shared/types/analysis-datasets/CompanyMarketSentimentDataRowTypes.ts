// Defines the company market sentiment data row (one 1h candle joined with daily volume, sentiment scores, and sector) and the sentiment scores.
import { SECTORS } from "../../ValueList/Sectors.ts";
import type { Sentiment } from "../analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Sector } from "../domain/SectorTypes.ts";
import type { TableColumn, TableRow } from "../domain/TableColumnTypes.ts";

/** The score of each sentiment rating, the single source for the SentimentScore type and Librarium's table rule. */
export const SENTIMENT_SCORES = {
  "very-pessimistic": -2,
  pessimistic: -1,
  neutral: 0,
  optimistic: 1,
  "very-optimistic": 2,
} as const satisfies Record<Sentiment, number>;

export type SentimentScore = (typeof SENTIMENT_SCORES)[Sentiment];

/** The columns of the company market sentiment data, the single source for the row type and Librarium's table. */
export const COMPANY_MARKET_SENTIMENT_DATA_COLUMNS = {
  companyId: { type: "TEXT" },
  interval: { type: "TEXT", equals: "1h" },
  /** Real UTC start of the candle, in Date.toISOString() format. */
  startAt: { type: "TEXT" },
  open: { type: "REAL", greaterThan: 0 },
  high: { type: "REAL", greaterThan: 0 },
  low: { type: "REAL", greaterThan: 0 },
  close: { type: "REAL", greaterThan: 0 },
  volume: { type: "INTEGER", atLeast: 0 },
  /** Volume of the 1d candle of the candle's trading date, or null when that daily candle is not stored. */
  volumeDaily: { type: "INTEGER", nullable: true, atLeast: 0 },
  /** Score of the latest 7-day sentiment run made by the candle's end, or null when there is none. */
  sentimentBasic7d: { type: "INTEGER", nullable: true, values: Object.values(SENTIMENT_SCORES) },
  /** Score of the latest daily news rating made by the candle's end, or null when there is none. */
  sentimentNews1d: { type: "INTEGER", nullable: true, values: Object.values(SENTIMENT_SCORES) },
  /** The canonical sector of the company. */
  sector: { type: "TEXT", values: SECTORS },
} as const satisfies Record<string, TableColumn>;

/** One company over one 1h candle, with its daily volume and the sentiment that applies to it. */
export type CompanyMarketSentimentDataRow = TableRow<typeof COMPANY_MARKET_SENTIMENT_DATA_COLUMNS>;

export interface CompanyMarketSentimentDataRowFilters {
  companyId?: string;
  sector?: Sector;
  /** Inclusive start of the candle time, a UTC timestamp in Date.toISOString() format. */
  from?: string;
  /** Exclusive end of the candle time, a UTC timestamp in Date.toISOString() format, later than from. */
  to?: string;
  /** When true, keeps only the newest candle of each company. */
  latest?: boolean;
  /** Positive whole number that caps the rows returned. Omit for no cap. */
  limit?: number;
}
