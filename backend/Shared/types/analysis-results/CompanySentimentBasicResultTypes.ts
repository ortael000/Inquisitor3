// Defines the shared analysis results, runner contract, and sentiment ratings.
import type { Sector } from "../domain/SectorTypes.ts";
import type { TableColumn, TableRow } from "../domain/TableColumnTypes.ts";

/** The approved sentiment ratings, the single source for runtime checks and the Sentiment type. */
export const SENTIMENTS = [
  "very-optimistic",
  "optimistic",
  "neutral",
  "pessimistic",
  "very-pessimistic",
] as const;

export type Sentiment = (typeof SENTIMENTS)[number];

/** The columns of a basic sentiment result, the single source for its type and Librarium's table. */
export const COMPANY_SENTIMENT_BASIC_RESULT_COLUMNS = {
  companyId: { type: "TEXT" },
  sector: { type: "TEXT" } as TableColumn & { valueType: Sector },
  analysisType: { type: "TEXT", equals: "company-sentiment-basic" },
  /** Nonblank identifier of the prompt used, in "<sector>.sentiment" form. */
  promptId: { type: "TEXT", nonBlank: true },
  provider: { type: "TEXT" },
  /** Nonblank name of the provider model that produced the assessment. */
  model: { type: "TEXT", nonBlank: true },
  /** UTC timestamp for the analysis run in Date.toISOString() format. */
  runAt: { type: "TEXT" },
  /** Positive whole number of days in the search window. */
  windowDays: { type: "INTEGER", greaterThan: 0 },
  sentiment: { type: "TEXT", values: SENTIMENTS },
  /** Nonnegative whole number of sources counted in the analysis. */
  sourceCount: { type: "INTEGER", atLeast: 0 },
  /** Nonblank explanation of the rating. */
  rationale: { type: "TEXT", nonBlank: true },
} as const satisfies Record<string, TableColumn>;

export type CompanySentimentBasicResult = TableRow<typeof COMPANY_SENTIMENT_BASIC_RESULT_COLUMNS>;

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
