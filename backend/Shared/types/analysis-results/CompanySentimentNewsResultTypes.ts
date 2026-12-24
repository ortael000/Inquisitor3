// Defines the input and result of the daily news sentiment of one company.
import { SECTORS } from "../../ValueList/Sectors.ts";
import type { Company } from "../domain/CompanyTypes.ts";
import type { TableColumn, TableRow } from "../domain/TableColumnTypes.ts";
import type { NewsItemStored } from "../news/NewsTypes.ts";
import { SENTIMENTS } from "./CompanySentimentBasicResultTypes.ts";

/** The company, the UTC day, and the stored articles of that day to rate. */
export interface CompanySentimentNewsInput {
  company: Company;
  /** UTC day in YYYY-MM-DD format. */
  day: string;
  articles: NewsItemStored[];
}

/** The columns of a daily news rating, the single source for its type and Librarium's table. */
export const COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS = {
  companyId: { type: "TEXT" },
  sector: { type: "TEXT", values: SECTORS },
  /** UTC day in YYYY-MM-DD format. */
  day: { type: "TEXT", isDay: true },
  sentiment: { type: "TEXT", values: SENTIMENTS },
  /** Nonblank explanation of the rating. */
  rationale: { type: "TEXT", nonBlank: true },
  /** UTC timestamp (Date.toISOString() format) of the most recent collection time among the articles read. */
  latestCollectedAt: { type: "TEXT" },
  /**
   * UTC timestamp of the latest publication time among the articles read, never later than `runAt`. An article with only a date
   * counts as published at the earlier of its collection time and the end of its day. It places the rating on the candles.
   */
  latestPublishedAt: { type: "TEXT" },
  /** Positive whole number of articles sent to the model, at most the daily cap. */
  articleCount: { type: "INTEGER", greaterThan: 0 },
  provider: { type: "TEXT" },
  /** Nonblank name of the provider model that produced the rating. */
  model: { type: "TEXT", nonBlank: true },
  /** UTC timestamp for the run in Date.toISOString() format. Informational: not part of the row's key. */
  runAt: { type: "TEXT" },
} as const satisfies Record<string, TableColumn>;

/** The rating of one company for one UTC day, from its stored news. */
export type CompanySentimentNewsResult = TableRow<typeof COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS>;
