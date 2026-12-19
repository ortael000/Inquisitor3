// Saves collected news with their call log, and reads and corrects the stored full texts.
import { DatabaseSync } from "node:sqlite";
import type { NewsItemNew, NewsItemStored } from "../../Shared/types/news/NewsTypes.ts";
import type { NewCallLog } from "../../Shared/types/workflows/CallLogTypes.ts";
import { insertCallLog } from "./CallLog.ts";

const busyTimeoutMs = 5_000;

// Inserts the items and their company links on an open transaction. Returns how many articles were new.
function insertNewsItems(database: DatabaseSync, items: readonly NewsItemNew[]): number {
  const insert = database.prepare(`
    INSERT INTO news_item_table (title, url, normalizedUrl, publishedAt, source, sourceType, summaryEn, language,
      sector, queriedCompanyId, fullText, fetchStatus, fetchError, collectedAt, publishedPrecision)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (normalizedUrl) DO NOTHING
  `);
  const findId = database.prepare("SELECT id FROM news_item_table WHERE normalizedUrl = ?");
  const link = database.prepare("INSERT OR IGNORE INTO news_item_company_table (newsId, companyId) VALUES (?, ?)");
  let insertedCount = 0;

  for (const item of items) {
    insertedCount += Number(insert.run(
      item.title, item.url, item.normalizedUrl, item.publishedAt, item.source, item.sourceType, item.summaryEn,
      item.language, item.sector, item.queriedCompanyId, item.fullText, item.fetchStatus, item.fetchError,
      item.collectedAt, item.publishedPrecision,
    ).changes);
    const id = findId.get(item.normalizedUrl)?.id;
    if (typeof id !== "number") throw new Error(`The news item ${item.normalizedUrl} could not be stored.`);
    for (const companyId of item.companyIds) link.run(id, companyId);
  }
  return insertedCount;
}

/**
 * Writes one company's news, company links, and call log entry in one transaction.
 * An article already stored (same normalizedUrl) is not stored again, but gains its missing company links.
 * The entry's details receive insertedCount, and the stored articles are added to its duplicateCount.
 */
export function saveCompanyNewsCollection(
  databasePath: string,
  items: readonly NewsItemNew[],
  log: NewCallLog,
): { insertedCount: number; duplicateCount: number } {
  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    database.exec("BEGIN IMMEDIATE");
    const insertedCount = insertNewsItems(database, items);
    const duplicateCount = items.length - insertedCount;
    insertCallLog(database, {
      ...log,
      details: { ...log.details, insertedCount, duplicateCount: Number(log.details.duplicateCount ?? 0) + duplicateCount },
    });
    database.exec("COMMIT");
    return { insertedCount, duplicateCount };
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}

export type NewsItemText = Pick<NewsItemStored, "id" | "queriedCompanyId" | "source" | "url" | "title" | "summaryEn" | "language"> &
  { fullText: string };

/** A new text for one item. A removed text comes with the status and reason that explain it. */
export type NewsItemTextUpdate =
  | { id: number; fullText: string }
  | { id: number; fullText: null; fetchStatus: "error"; fetchError: string };

/** The items that have a full text, read without writing to the file. */
export function readNewsItemText(databasePath: string): NewsItemText[] {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    return database.prepare(`
      SELECT id, queriedCompanyId, source, url, title, summaryEn, language, fullText
      FROM news_item_table WHERE fullText IS NOT NULL ORDER BY id
    `).all() as unknown as NewsItemText[];
  } finally {
    database.close();
  }
}

/** Writes all the corrections in one transaction. */
export function updateNewsItemText(databasePath: string, updates: readonly NewsItemTextUpdate[]): void {
  if (updates.length === 0) return;
  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    database.exec("BEGIN IMMEDIATE");
    const replace = database.prepare("UPDATE news_item_table SET fullText = ? WHERE id = ?");
    const remove = database.prepare("UPDATE news_item_table SET fullText = NULL, fetchStatus = ?, fetchError = ? WHERE id = ?");
    for (const update of updates) {
      if (update.fullText === null) remove.run(update.fetchStatus, update.fetchError, update.id);
      else replace.run(update.fullText, update.id);
    }
    database.exec("COMMIT");
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}
