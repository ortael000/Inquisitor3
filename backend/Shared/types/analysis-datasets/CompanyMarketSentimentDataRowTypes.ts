// Defines the company market sentiment data row (one 1h candle joined with daily volume, sentiment scores, and sector) and the sentiment scores.
import type { Sentiment } from "../analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Sector } from "../domain/SectorTypes.ts";

/** The score of each sentiment rating, the single source for the SentimentScore type and Librarium's table rule. */
export const SENTIMENT_SCORES = {
  "very-pessimistic": -2,
  pessimistic: -1,
  neutral: 0,
  optimistic: 1,
  "very-optimistic": 2,
} as const satisfies Record<Sentiment, number>;

export type SentimentScore = (typeof SENTIMENT_SCORES)[Sentiment];

/** One company over one 1h candle, with its daily volume and the sentiment that applies to it. */
export interface CompanyMarketSentimentDataRow {
  companyId: string;
  interval: "1h";
  /** Real UTC start of the candle, in Date.toISOString() format. */
  startAt: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** Volume of the 1d candle of the candle's trading date, or null when that daily candle is not stored. */
  volumeDaily: number | null;
  /** Score of the latest 7-day sentiment run made by the candle's end, or null when there is none. */
  sentimentBasic7d: SentimentScore | null;
  /** Score of the latest daily news rating made by the candle's end, or null when there is none. */
  sentimentNews1d: SentimentScore | null;
  /** The canonical sector of the company. */
  sector: Sector;
}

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
