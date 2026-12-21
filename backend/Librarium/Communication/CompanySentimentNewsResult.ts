// Finds the company-days of stored news that still need a sentiment rating, and saves and reads the ratings.
import { DatabaseSync } from "node:sqlite";
import type { CompanySentimentNewsResult } from "../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import type { NewsItemStored } from "../../Shared/types/news/NewsTypes.ts";
import { latestTimestamp } from "../../Shared/Helpers/latestTimestamp.ts";
import { isPositiveWholeNumber, isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";
import { MAX_ARTICLES_PER_DAY } from "../../Shared/ValueList/DailyNewsLimits.ts";

const busyTimeoutMs = 5_000;
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

/** A company and UTC day with the articles to rate, most recent first. */
export interface CompanySentimentNewsPending {
  companyId: string;
  day: string;
  articles: NewsItemStored[];
}

/**
 * Lists the company-days with at least one linked article (`news_item_company_table`) whose UTC publication day (first 10
 * characters of `publishedAt`) is up to `today` (UTC YYYY-MM-DD), or, by default, up to and including it (`includeToday` false excludes today).
 * Each keeps its `maxArticles` most recent articles. It is returned only when no stored rating for that company and day
 * has the same latest collection time and article count as the articles kept.
 */
export function findCompanySentimentNewsPending(
  databasePath: string,
  today: string,
  { maxArticles = MAX_ARTICLES_PER_DAY, includeToday = true }: { maxArticles?: number; includeToday?: boolean } = {},
): CompanySentimentNewsPending[] {
  if (!dayPattern.test(today)) throw new RangeError("Expected today as a UTC date in YYYY-MM-DD format.");
  if (!isPositiveWholeNumber(maxArticles)) throw new RangeError("The article limit must be a positive whole number.");

  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    // The kept articles of each company-day, most recent first.
    const kept = database.prepare(`
      SELECT companyId, day, id, collectedAt FROM (
        SELECT link.companyId AS companyId, substr(item.publishedAt, 1, 10) AS day, item.id AS id,
          item.collectedAt AS collectedAt,
          ROW_NUMBER() OVER (
            PARTITION BY link.companyId, substr(item.publishedAt, 1, 10) ORDER BY item.publishedAt DESC, item.id DESC
          ) AS rank
        FROM news_item_table item JOIN news_item_company_table link ON link.newsId = item.id
        WHERE substr(item.publishedAt, 1, 10) ${includeToday ? "<=" : "<"} ?
      ) WHERE rank <= ?
      ORDER BY day, companyId, rank
    `).all(today, maxArticles) as unknown as { companyId: string; day: string; id: number; collectedAt: string }[];

    const rated = new Set(
      (database.prepare("SELECT companyId, day, latestCollectedAt, articleCount FROM company_sentiment_news_result_table").all() as
        unknown as { companyId: string; day: string; latestCollectedAt: string; articleCount: number }[])
        .map(row => `${row.companyId}|${row.day}|${row.latestCollectedAt}|${row.articleCount}`),
    );

    const groups = new Map<string, { companyId: string; day: string; ids: number[]; collected: string[] }>();
    for (const { companyId, day, id, collectedAt } of kept) {
      const key = `${companyId}|${day}`;
      const group = groups.get(key) ?? { companyId, day, ids: [], collected: [] };
      group.ids.push(id);
      group.collected.push(collectedAt);
      groups.set(key, group);
    }

    const findItem = database.prepare("SELECT * FROM news_item_table WHERE id = ?");
    const findLinks = database.prepare("SELECT companyId FROM news_item_company_table WHERE newsId = ? ORDER BY companyId");
    return [...groups.values()]
      .filter(group => !rated.has(`${group.companyId}|${group.day}|${latestTimestamp(group.collected)}|${group.ids.length}`))
      .map(({ companyId, day, ids }) => ({
        companyId,
        day,
        articles: ids.map(id => ({
          ...findItem.get(id),
          companyIds: findLinks.all(id).map(link => link.companyId),
        }) as unknown as NewsItemStored),
      }));
  } finally {
    database.close();
  }
}

/** Reads the stored ratings of one company, newest run first. `from` is inclusive and `to` exclusive, both on `runAt`. */
export function findCompanySentimentNewsResults(
  databasePath: string,
  { companyId, from, to, limit }: { companyId: string; from?: string; to?: string; limit?: number },
): CompanySentimentNewsResult[] {
  if (from !== undefined && !isUtcTimestamp(from) || to !== undefined && !isUtcTimestamp(to)) {
    throw new RangeError("Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
  if (limit !== undefined && !isPositiveWholeNumber(limit)) {
    throw new RangeError("The limit must be a positive whole number.");
  }
  const clauses = ["companyId = ?"];
  const parameters: (string | number)[] = [companyId];
  if (from !== undefined) { clauses.push("runAt >= ?"); parameters.push(from); }
  if (to !== undefined) { clauses.push("runAt < ?"); parameters.push(to); }
  if (limit !== undefined) parameters.push(limit);

  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    return database.prepare(`
      SELECT companyId, sector, day, sentiment, rationale, latestCollectedAt, latestPublishedAt, articleCount, provider, model, runAt
      FROM company_sentiment_news_result_table WHERE ${clauses.join(" AND ")}
      ORDER BY runAt DESC, day DESC, latestCollectedAt DESC, articleCount DESC
      ${limit === undefined ? "" : "LIMIT ?"}
    `).all(...parameters).map(row => ({ ...row }) as unknown as CompanySentimentNewsResult);
  } finally {
    database.close();
  }
}

/** Saves the ratings in one transaction. A rating with the same company, day, latest collection time, and article count throws. */
export function saveCompanySentimentNewsResult(databasePath: string, results: readonly CompanySentimentNewsResult[]): void {
  if (results.length === 0) return;

  for (const result of results) {
    if (!dayPattern.test(result.day) || !isUtcTimestamp(result.runAt) ||
        !isUtcTimestamp(result.latestCollectedAt) || result.latestCollectedAt > result.runAt ||
        !isUtcTimestamp(result.latestPublishedAt) || result.latestPublishedAt > result.runAt ||
        !isPositiveWholeNumber(result.articleCount) || !result.rationale.trim() || !result.model.trim()) {
      throw new RangeError(
        "Expected a YYYY-MM-DD day, UTC collection, publication and run times with the collection and publication no later than the run, a positive article count, and a nonblank rationale and model.",
      );
    }
  }

  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    database.exec("BEGIN IMMEDIATE");
    const insert = database.prepare(`
      INSERT INTO company_sentiment_news_result_table
        (companyId, sector, day, sentiment, rationale, latestCollectedAt, latestPublishedAt, articleCount, provider, model, runAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of results) {
      try {
        insert.run(r.companyId, r.sector, r.day, r.sentiment, r.rationale, r.latestCollectedAt, r.latestPublishedAt, r.articleCount,
          r.provider, r.model, r.runAt);
      } catch (error) {
        if (error instanceof Error && /UNIQUE|PRIMARY KEY/.test(error.message)) {
          throw new Error(`A rating already exists for ${r.companyId}, ${r.day}, ${r.latestCollectedAt}, ${r.articleCount} articles.`);
        }
        throw error;
      }
    }
    database.exec("COMMIT");
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}
