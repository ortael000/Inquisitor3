// Tests the latest of a list of UTC timestamps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { latestTimestamp } from "../latestTimestamp.ts";

test("returns the latest timestamp whatever the order", () => {
  const a = "2026-12-15T09:00:00.000Z";
  const b = "2026-12-15T23:59:59.999Z";
  const c = "2026-12-14T23:59:59.999Z";
  assert.equal(latestTimestamp([a, b, c]), b);
  assert.equal(latestTimestamp([b, c, a]), b);
  assert.equal(latestTimestamp([a]), a);
});

test("throws for an empty list or an invalid timestamp", () => {
  assert.throws(() => latestTimestamp([]), /at least one/);
  assert.throws(() => latestTimestamp(["2026-12-15T09:00:00.000Z", "2026-12-15"]), /UTC timestamp/);
  assert.throws(() => latestTimestamp(["2026-12-15T09:00:00Z"]), /UTC timestamp/);
});
