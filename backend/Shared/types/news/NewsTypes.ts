// Defines the news item contracts: the raw provider output, the stored record, and the news call details.
import { SECTORS } from "../../ValueList/Sectors.ts";
import { SOURCE_TYPES } from "../../ValueList/SourceTypes.ts";
import type { Sector } from "../domain/SectorTypes.ts";
import type { TableColumn, TableRow } from "../domain/TableColumnTypes.ts";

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

/** The columns of a stored news item, the single source for its types and Librarium's table. */
export const NEWS_ITEM_COLUMNS = {
  id: { type: "INTEGER", isId: true },
  title: { type: "TEXT", nonBlank: true },
  /** URL as given by the provider, not yet normalised. */
  url: { type: "TEXT" },
  /** URL without utm_* parameters and #fragment. Unique in storage. */
  normalizedUrl: { type: "TEXT", unique: true },
  /** UTC publication timestamp in Date.toISOString() format. */
  publishedAt: { type: "TEXT" },
  /** Name of the outlet or author. */
  source: { type: "TEXT", nonBlank: true },
  sourceType: { type: "TEXT", values: SOURCE_TYPES },
  /** Summary written in English. */
  summaryEn: { type: "TEXT", nonBlank: true },
  /** Original language of the article, as an ISO 639-1 code such as "fr". */
  language: { type: "TEXT" },
  /** The single sector the item is filed under. */
  sector: { type: "TEXT", values: SECTORS },
  /** Company the call was made for. Null when the call targeted a sector. */
  queriedCompanyId: { type: "TEXT", nullable: true },
  /** Full article text. Null when it could not be fetched. */
  fullText: { type: "TEXT", nullable: true },
  fetchStatus: { type: "TEXT", values: NEWS_ITEM_FETCH_STATUSES },
  /** Error message when the fetch failed. Null otherwise. */
  fetchError: { type: "TEXT", nullable: true },
  /** UTC timestamp of the collection in Date.toISOString() format. */
  collectedAt: { type: "TEXT" },
  publishedPrecision: { type: "TEXT", defaultValue: "day", values: NEWS_ITEM_PUBLISHED_PRECISIONS },
} as const satisfies Record<string, TableColumn>;

/** One validated and stored news item. */
export interface NewsItemStored extends TableRow<typeof NEWS_ITEM_COLUMNS> {
  /** IDs of the companies the item mentions, read from the link table. */
  companyIds: string[];
}

/** One news item read from the provider answer, with its publication time in UTC. */
export type NewsItemRaw = Pick<NewsItemStored, "title" | "url" | "publishedAt" | "publishedPrecision" | "source" |
  "sourceType" | "summaryEn" | "language" | "companyIds" | "sector">;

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
