// Tests date filtering, URL checks, URL normalisation, and duplicate merging of news items.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { RawNewsItem } from "../../../Shared/types/news/NewsTypes.ts";
import { cleanNewsItems } from "../cleanNewsItems.ts";

const item: RawNewsItem = {
  title: "Title", url: "https://example.com/a", publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day", source: "Reuters", sourceType: "press",
  summaryEn: "Summary.", language: "en", companyIds: ["nvidia"], sector: "nasdaq-ai",
};

test("keeps both bounds and drops dates outside them and URLs that are not web addresses", () => {
  const result = cleanNewsItems([
    { ...item, url: "https://example.com/1", publishedAt: "2026-12-14T00:00:00.000Z", publishedPrecision: "minute" },
    { ...item, url: "https://example.com/2", publishedAt: "2026-12-16T23:59:59.999Z", publishedPrecision: "minute" },
    { ...item, publishedAt: "2026-12-13T23:59:59.999Z", publishedPrecision: "minute" },
    { ...item, publishedAt: "2026-12-17T00:00:00.000Z", publishedPrecision: "minute" },
    { ...item, url: "not a url" },
    { ...item, url: "ftp://example.com/a" },
  ], "2026-12-14", "2026-12-16");
  assert.equal(result.items.length, 2);
  assert.equal(result.rejectedDateCount, 2);
  assert.equal(result.rejectedUrlCount, 2);
});

test("normalises the URL and merges the companies of duplicates", () => {
  const result = cleanNewsItems([
    { ...item, url: "https://Example.com/Path?id=1&utm_source=x#part" },
    { ...item, title: "Again", url: "https://example.com/Path?id=1&utm_medium=y", companyIds: ["amd", "nvidia"] },
  ], "2026-12-14", "2026-12-16");
  assert.equal(result.duplicateCount, 1);
  assert.deepEqual(result.items.map(entry => [entry.title, entry.normalizedUrl, entry.companyIds]),
    [["Title", "https://example.com/Path?id=1", ["nvidia", "amd"]]]);
});

test("keeps a date-only item on the first and last day and drops it on the days around", () => {
  const items = ["2026-12-13", "2026-12-14", "2026-12-16", "2026-12-17"].map(day =>
    ({ ...item, url: `https://example.com/${day}`, publishedAt: `${day}T12:00:00.000Z` }));
  const result = cleanNewsItems(items, "2026-12-14", "2026-12-16");
  assert.deepEqual(result.items.map(entry => entry.publishedAt.slice(0, 10)), ["2026-12-14", "2026-12-16"]);
  assert.equal(result.rejectedDateCount, 2);
});
