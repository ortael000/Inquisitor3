// Defines the shared result types for company sentiment analysis.
import type { Sector } from "./SectorTypes";

export type Sentiment =
  | "very-optimistic"
  | "optimistic"
  | "neutral"
  | "pessimistic"
  | "very-pessimistic";

export interface SentimentResult {
  companyId: string;
  sector: Sector;
  analysisType: "sentiment";
  provider: string;
  /** UTC timestamp for the analysis run in Date.toISOString() format. */
  runAt: string;
  /** Positive whole number of days in the search window. */
  windowDays: number;
  sentiment: Sentiment;
  /** Nonnegative whole number of sources counted in the analysis. */
  sourceCount: number;
  /** Nonblank explanation of the rating. */
  rationale: string;
}

export interface SentimentResultFilters {
  companyId?: string;
  sector?: Sector;
  windowDays?: number;
  /** Inclusive UTC timestamp in Date.toISOString() format. */
  from?: string;
  /** Exclusive UTC timestamp in Date.toISOString() format. */
  to?: string;
}
