// Defines the input and result of the daily news sentiment of one company.
import type { Company } from "../domain/CompanyTypes.ts";
import type { Sector } from "../domain/SectorTypes.ts";
import type { NewsItemStored } from "../news/NewsTypes.ts";
import type { Sentiment } from "./CompanySentimentBasicResultTypes.ts";

/** The company, the UTC day, and the stored articles of that day to rate. */
export interface CompanySentimentNewsInput {
  company: Company;
  /** UTC day in YYYY-MM-DD format. */
  day: string;
  articles: NewsItemStored[];
}

/** The rating of one company for one UTC day, from its stored news. */
export interface CompanySentimentNewsResult {
  companyId: string;
  sector: Sector;
  /** UTC day in YYYY-MM-DD format. */
  day: string;
  sentiment: Sentiment;
  /** Nonblank explanation of the rating. */
  rationale: string;
  /** UTC timestamp (Date.toISOString() format) of the most recent collection time among the articles read. */
  latestCollectedAt: string;
  /** Positive whole number of articles sent to the model, at most the daily cap. */
  articleCount: number;
  provider: string;
  /** Nonblank name of the provider model that produced the rating. */
  model: string;
  /** UTC timestamp for the run in Date.toISOString() format. Informational: not part of the row's key. */
  runAt: string;
}
