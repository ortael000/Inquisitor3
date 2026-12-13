// Defines the global analysis row (one 1h candle joined with daily volume, sentiment scores, and sector) and the sentiment scores.
import type { Sentiment } from "../analysis-results/SentimentResultTypes.ts";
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
export interface GlobalAnalysisRow {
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
  dailyVolume: number | null;
  /** Score of the 1-day sentiment that applies to the candle, or null when no run exists yet. */
  sentiment1d: SentimentScore | null;
  /** Score of the 3-day sentiment that applies to the candle, or null when no run exists yet. */
  sentiment3d: SentimentScore | null;
  /** Score of the 14-day sentiment that applies to the candle, or null when no run exists yet. */
  sentiment14d: SentimentScore | null;
  /** The canonical sector of the company. */
  sector: Sector;
}

export interface GlobalAnalysisRowFilters {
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
