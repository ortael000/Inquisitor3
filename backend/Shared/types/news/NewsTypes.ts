// Defines the news item contracts: the raw provider output, the stored record, and the news call details.
import type { SourceType } from "../../ValueList/SourceTypes.ts";
import type { Sector } from "../domain/SectorTypes.ts";

/** How the full text of a news item was obtained, or why it was not. */
export const NEWS_ITEM_FETCH_STATUSES = [
  "direct",
  "deepseek_fetch",
  "paywall",
  "blocked",
  "not_found",
  "error",
] as const;

export type NewsItemFetchStatus = (typeof NEWS_ITEM_FETCH_STATUSES)[number];

/** How exact a publication time is: to the minute, or only the day (then stored at 12:00 UTC). */
export const NEWS_ITEM_PUBLISHED_PRECISIONS = ["minute", "day"] as const;

export type NewsItemPublishedPrecision = (typeof NEWS_ITEM_PUBLISHED_PRECISIONS)[number];

/** One news item read from the provider answer, with its publication time in UTC. */
export interface NewsItemRaw {
  title: string;
  /** URL as given by the provider, not yet normalised. */
  url: string;
  /** UTC publication timestamp in Date.toISOString() format. */
  publishedAt: string;
  publishedPrecision: NewsItemPublishedPrecision;
  /** Name of the outlet or author. */
  source: string;
  sourceType: SourceType;
  /** Summary written in English. */
  summaryEn: string;
  /** Original language of the article, as an ISO 639-1 code such as "fr". */
  language: string;
  /** IDs of the companies the item mentions. */
  companyIds: string[];
  /** The single sector the item is filed under. */
  sector: Sector;
}

/** One validated and stored news item. */
export interface NewsItemStored extends Omit<NewsItemRaw, "companyIds"> {
  id: number;
  /** URL without utm_* parameters and #fragment. Unique in storage. */
  normalizedUrl: string;
  /** IDs of the companies the item mentions, read from the link table. */
  companyIds: string[];
  /** Company the call was made for. Null when the call targeted a sector. */
  queriedCompanyId: string | null;
  /** Full article text. Null when it could not be fetched. */
  fullText: string | null;
  fetchStatus: NewsItemFetchStatus;
  /** Error message when the fetch failed. Null otherwise. */
  fetchError: string | null;
  /** UTC timestamp of the collection in Date.toISOString() format. */
  collectedAt: string;
}

/** Counters stored in the call log `details` of a news call. */
export interface CompanyNewsCollectionCallDetails {
  dateFrom: string;
  dateTo: string;
  receivedCount: number;
  rejectedTypeCount: number;
  rejectedDateCount: number;
  rejectedUrlCount: number;
  duplicateCount: number;
  insertedCount: number;
  fullTextMissingCount: number;
  /** Items whose page date differs from the provider's date by more than one day. */
  dateMismatchCount: number;
  /** Stored texts that share little with their summary. They are kept. */
  textFlaggedCount: number;
}

/** A validated item whose date is inside the searched range and whose URL has been normalised. */
export interface NewsItemClean extends NewsItemRaw {
  /** URL without utm_* parameters and #fragment. */
  normalizedUrl: string;
}

/** One item ready to store: a stored news item before storage assigns its id. */
export type NewsItemNew = Omit<NewsItemStored, "id">;

/** The outcome of the news collection for one company. */
export interface CompanyNewsCollectionResult {
  companyId: string;
  sector: Sector;
  ok: boolean;
  /** Error message when the collection failed. Null otherwise. */
  errorMessage: string | null;
  items: NewsItemNew[];
  details: CompanyNewsCollectionCallDetails;
  /** The doubtful texts counted in details.textFlaggedCount. */
  flaggedTexts: { url: string; overlap: number }[];
  /** UTC timestamp of the provider call in Date.toISOString() format. */
  runAt: string;
}
