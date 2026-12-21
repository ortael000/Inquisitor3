// Tests the time at which a news item counts as published.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNewsItemPublishedAt } from "../buildNewsItemPublishedAt.ts";

test("an item with a minute precision keeps its time", () => {
  assert.equal(
    buildNewsItemPublishedAt({ publishedAt: "2026-12-15T09:30:00.000Z", publishedPrecision: "minute" }),
    "2026-12-15T09:30:00.000Z",
  );
});

test("an item with a day precision counts as published at the end of its day", () => {
  assert.equal(
    buildNewsItemPublishedAt({ publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" }),
    "2026-12-15T23:59:59.999Z",
  );
});
