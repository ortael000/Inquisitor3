// Defines the shared analysis results, runner contract, and sentiment ratings.
import type { Sector } from "./SectorTypes.ts";

/** The approved sentiment ratings, the single source for runtime checks and the Sentiment type. */
export const SENTIMENTS = [
  "very-optimistic",
  "optimistic",
  "neutral",
  "pessimistic",
  "very-pessimistic",
] as const;

export type Sentiment = (typeof SENTIMENTS)[number];

export interface SentimentResult {
  companyId: string;
  sector: Sector;
  analysisType: "sentiment";
  /** Nonblank identifier of the prompt used, in "<sector>.<analysisType>" form. */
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
export type AnalysisResult = SentimentResult;

/** Runs a predefined analysis and returns a batch of its result type. */
export type AnalysisRunner<TResult extends AnalysisResult> = () => Promise<TResult[]>;

export interface SentimentResultFilters {
  companyId?: string;
  sector?: Sector;
  promptId?: string;
  windowDays?: number;
  /** Required inclusive start, a UTC timestamp in Date.toISOString() format. */
  from: string;
  /** Required exclusive end, a UTC timestamp in Date.toISOString() format, later than from. */
  to: string;
}
