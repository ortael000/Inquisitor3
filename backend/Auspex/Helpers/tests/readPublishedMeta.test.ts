// Tests the publication date read from a page's meta tag and JSON-LD data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHTML } from "linkedom";
import { readPublishedMeta } from "../readPublishedMeta.ts";

const now = Date.parse("2026-12-16T22:00:00.000Z");
const read = (head: string) =>
  readPublishedMeta(parseHTML(`<html><head>${head}</head><body></body></html>`).document as unknown as Document, now);
const meta = (value: string): string => `<meta property="article:published_time" content="${value}">`;
const jsonLd = (data: unknown): string => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
const minute = { publishedAt: "2026-12-15T19:30:00.000Z", publishedPrecision: "minute" };

test("reads the meta tag first, converted to UTC", () => {
  assert.deepEqual(read(meta("2026-12-15T14:30:00-05:00") + jsonLd({ datePublished: "2026-12-01" })), minute);
});

test("reads JSON-LD as one object, a list, or a graph", () => {
  const article = { "@type": "NewsArticle", datePublished: "2026-12-15T14:30:00-05:00" };
  for (const data of [article, [{ "@type": "Organization" }, article], { "@graph": [{}, article] }]) {
    assert.deepEqual(read(jsonLd(data)), minute);
  }
  assert.deepEqual(read(jsonLd({ datePublished: "2026-12-15" })),
    { publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" });
});

test("gives null for a missing, invalid, or future date and never throws", () => {
  for (const head of [
    "", meta("yesterday"), meta("2026-12-15T14:30:00"), meta("2027-01-01"),
    jsonLd({ datePublished: 20261215 }), '<script type="application/ld+json">{broken</script>', jsonLd(null),
  ]) {
    assert.equal(read(head), null, head);
  }
});

test("falls back to JSON-LD when the meta tag is invalid", () => {
  assert.deepEqual(read(meta("soon") + jsonLd({ datePublished: "2026-12-15T19:30:00Z" })), minute);
});
