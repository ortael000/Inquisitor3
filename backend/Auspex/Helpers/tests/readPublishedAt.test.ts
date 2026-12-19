// Tests the reading of publication dates and times and their conversion to UTC.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readPublishedAt } from "../readPublishedAt.ts";

const now = Date.parse("2026-12-16T22:00:00.000Z");
const read = (value: unknown): string | undefined => {
  const result = readPublishedAt(value, now);
  return result && `${result.publishedAt} ${result.publishedPrecision}`;
};

test("converts a time with a zone to UTC, also across midnight", () => {
  assert.equal(read("2026-12-15T14:30:00Z"), "2026-12-15T14:30:00.000Z minute");
  assert.equal(read("2026-12-15T14:30-05:00"), "2026-12-15T19:30:00.000Z minute");
  assert.equal(read("2026-12-15T23:30:00-07:00"), "2026-12-16T06:30:00.000Z minute");
  assert.equal(read("2026-12-15T00:30:00.000+02:00"), "2026-12-14T22:30:00.000Z minute");
  assert.equal(read("2026-12-15T12:00:00+14:00"), "2026-12-14T22:00:00.000Z minute");
});

test("places a date alone at noon UTC with day precision", () => {
  assert.equal(read("2026-12-15"), "2026-12-15T12:00:00.000Z day");
});

test("rejects a time without a zone, a bad offset, an impossible date, and other formats", () => {
  for (const value of [
    "2026-12-15T14:30:00", "2026-12-15T14:30:00+14:30", "2026-12-15T14:30:00-25:00", "2026-12-15T14:30:00+0200",
    "2026-12-15T24:00:00Z", "2026-02-31", "2026-02-31T10:00:00Z", "15/12/2026", "December 15, 2026", "", 20261215,
  ]) {
    assert.equal(read(value), undefined, String(value));
  }
});

test("rejects a date more than 24 hours ahead", () => {
  assert.equal(read("2026-12-17T22:00:00Z"), "2026-12-17T22:00:00.000Z minute");
  assert.equal(read("2026-12-17T22:01:00Z"), undefined);
  assert.equal(read("2026-12-18"), undefined);
});
