// Defines the shared analysis results, runner contract, and sentiment ratings.
import type { Sector } from "../domain/SectorTypes.ts";

/** The approved sentiment ratings, the single source for runtime checks and the Sentiment type. */
export const SENTIMENTS = [
  "very-optimistic",
  "optimistic",
  "neutral",
  "pessimistic",
  "very-pessimistic",
] as const;

export type Sentiment = (typeof SENTIMENTS)[number];

export interface CompanySentimentBasicResult {
  companyId: string;
  sector: Sector;
  analysisType: "company-sentiment-basic";
  /** Nonblank identifier of the prompt used, in "<sector>.sentiment" form. */
  promptId: string;
  provider: string;
  /** Nonblank name of the provider model that produced the assessment. */
  model: string;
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

/** Supported analysis output types. */
export type AnalysisResult = CompanySentimentBasicResult;

/** Runs a predefined analysis and returns a batch of its result type. */
export type AnalysisRunner<TResult extends AnalysisResult> = () => Promise<TResult[]>;

export interface CompanySentimentBasicResultFilters {
  companyId?: string;
  sector?: Sector;
  promptId?: string;
  windowDays?: number;
  /** Inclusive start, a UTC timestamp in Date.toISOString() format. */
  from?: string;
  /** Exclusive end, a UTC timestamp in Date.toISOString() format, later than from. */
  to?: string;
  /** When true, keeps only the most recent row for each company and window. */
  latest?: boolean;
  /** Positive whole number that caps the rows returned. Omit for no cap. */
  limit?: number;
}
