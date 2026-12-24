// Tests the time at which a news item counts as published.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNewsItemPublishedAt } from "../buildNewsItemPublishedAt.ts";

test("an item with a minute precision keeps its time", () => {
  assert.equal(
    buildNewsItemPublishedAt({ publishedAt: "2026-12-15T09:30:00.000Z", publishedPrecision: "minute", collectedAt: "2026-12-15T17:00:00.000Z" }),
    "2026-12-15T09:30:00.000Z",
  );
});

test("an item with a day precision collected on its own day counts as published at its collection time", () => {
  assert.equal(
    buildNewsItemPublishedAt({ publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day", collectedAt: "2026-12-15T17:00:00.000Z" }),
    "2026-12-15T17:00:00.000Z",
  );
});

test("an item with a day precision collected on a later day counts as published at the end of its day", () => {
  assert.equal(
    buildNewsItemPublishedAt({ publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day", collectedAt: "2026-12-16T09:00:00.000Z" }),
    "2026-12-15T23:59:59.999Z",
  );
});
