// Drops news items outside the date range or with a bad URL, normalises URLs, and merges duplicates.
import type { CleanNewsItem, RawNewsItem } from "../../Shared/types/news/NewsTypes.ts";

// Removes utm_* parameters and the #fragment. The URL parser already lowercases the host.
function normalizeUrl(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname) return undefined;
  url.hash = "";
  for (const name of [...url.searchParams.keys()]) {
    if (name.toLowerCase().startsWith("utm_")) url.searchParams.delete(name);
  }
  return url.href;
}

export function cleanNewsItems(
  items: readonly RawNewsItem[],
  dateFrom: string,
  dateTo: string,
): { items: CleanNewsItem[]; rejectedDateCount: number; rejectedUrlCount: number; duplicateCount: number } {
  const byUrl = new Map<string, CleanNewsItem>();
  let rejectedDateCount = 0;
  let rejectedUrlCount = 0;
  let duplicateCount = 0;

  for (const item of items) {
    // The range covers whole UTC days. A day-precision item sits at noon, inside its own day.
    const day = item.publishedAt.slice(0, 10);
    if (day < dateFrom || day > dateTo) {
      rejectedDateCount++;
      continue;
    }
    const normalizedUrl = normalizeUrl(item.url);
    if (!normalizedUrl) {
      rejectedUrlCount++;
      continue;
    }
    const first = byUrl.get(normalizedUrl);
    if (first) {
      duplicateCount++;
      first.companyIds = [...new Set([...first.companyIds, ...item.companyIds])];
    } else {
      byUrl.set(normalizedUrl, { ...item, normalizedUrl });
    }
  }
  return { items: [...byUrl.values()], rejectedDateCount, rejectedUrlCount, duplicateCount };
}
