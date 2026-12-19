// Tests the validation of news items returned by the provider.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readNewsItems } from "../readNewsItems.ts";

const item = {
  title: "Title", url: "https://example.com/a", publishedAt: "2026-12-15", source: "Reuters", sourceType: "press",
  summaryEn: "Summary.", language: "en", companyIds: ["nvidia"], sector: "nasdaq-ai",
};

test("keeps valid items and counts the invalid ones", () => {
  const invalid = [
    null, { ...item, title: " " }, { ...item, publishedAt: "2026-13-01" }, { ...item, sourceType: "rumour" },
    { ...item, sector: "banking" }, { ...item, companyIds: "nvidia" }, { ...item, companyIds: [1] },
    { ...item, summaryEn: undefined },
  ];
  const result = readNewsItems({ items: [item, ...invalid] });
  const read = { ...item, publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" };
  assert.deepEqual(result, { items: [read], rejectedTypeCount: invalid.length });
});

test("removes unknown company IDs and keeps the item even when none is left", () => {
  const { items, rejectedTypeCount } = readNewsItems({
    items: [{ ...item, companyIds: ["nvidia", "unknown-co", "nvidia"] }, { ...item, companyIds: ["unknown-co"] }],
  });
  assert.deepEqual(items.map(entry => entry.companyIds), [["nvidia"], []]);
  assert.equal(rejectedTypeCount, 0);
});

test("accepts an empty list and rejects an answer without a list", () => {
  assert.deepEqual(readNewsItems({ items: [] }), { items: [], rejectedTypeCount: 0 });
  assert.throws(() => readNewsItems({ news: [] }), /list of news items/);
});
