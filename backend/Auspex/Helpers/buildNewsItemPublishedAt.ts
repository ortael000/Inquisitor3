// Gives the time at which a news item counts as published, for placing a daily rating on the candles.
import type { NewsItemStored } from "../../Shared/types/news/NewsTypes.ts";

/**
 * The item's publication time. An item with a minute precision keeps its time. An item with a day precision (date only)
 * counts as published at the earlier of its collection time and the end of its UTC day, `YYYY-MM-DDT23:59:59.999Z`: it
 * was already published when it was collected.
 */
export function buildNewsItemPublishedAt(
  { publishedAt, publishedPrecision, collectedAt }: Pick<NewsItemStored, "publishedAt" | "publishedPrecision" | "collectedAt">,
): string {
  if (publishedPrecision === "minute") return publishedAt;
  const endOfDay = `${publishedAt.slice(0, 10)}T23:59:59.999Z`;
  return collectedAt < endOfDay ? collectedAt : endOfDay;
}
