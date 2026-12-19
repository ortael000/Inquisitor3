// Tests how Yahoo answers are turned into candles, using saved real answers and small made-up ones.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readYahooChart } from "../readYahooChart.ts";

const later = new Date("2026-12-12T12:00:00.000Z");

function loadSample(name: string): { quotes: { open: number | null }[] } {
  return JSON.parse(readFileSync(new URL(`../samples/${name}`, import.meta.url), "utf8"));
}

// A made-up answer: one New York trading day, 2026-12-10, 09:30 to 16:00 local time.
const seconds = (time: string): number => Date.parse(time) / 1000;
const meta = {
  exchangeTimezoneName: "America/New_York",
  tradingPeriods: [[{ start: seconds("2026-12-10T14:30:00Z"), end: seconds("2026-12-10T21:00:00Z") }]],
};
const quote = (date: string, changes: object = {}): object =>
  ({ date, open: 10, high: 12, low: 9, close: 11, volume: 100, ...changes });
const read = (quotes: object[], interval: "1h" | "1d" = "1h", now: Date = later) =>
  readYahooChart("acme", interval, { meta, quotes }, now);

test("keeps regular candles and drops the holes and the closing candle (New York, half day)", () => {
  const candles = readYahooChart("nvidia", "1h", loadSample("nvda-1h.json"), later);
  const starts = candles.map(candle => candle.startAt);
  // 2025-11-28 closes at 13:00 New York (18:00 UTC): one null candle and one closing candle are dropped.
  assert.deepEqual(starts.filter(start => start.startsWith("2025-11-28")).map(start => start.slice(11, 16)),
    ["14:30", "15:30", "16:30"]);
  assert.ok(!starts.includes("2025-11-28T18:00:00.000Z"));
  assert.ok(!starts.includes("2026-12-11T21:00:00.000Z"));
  assert.ok(starts.includes("2026-12-11T20:30:00.000Z"));
  assert.ok(candles.every(candle => candle.companyId === "nvidia" && candle.interval === "1h"));
});

test("keeps a European first hour with volume 0, in summer and winter", () => {
  const candles = readYahooChart("volkswagen", "1h", loadSample("vow3-1h.json"), later);
  const volumeAt = (start: string) => candles.find(candle => candle.startAt === start)?.volume;
  assert.equal(volumeAt("2026-07-15T07:00:00.000Z"), 0);
  assert.equal(volumeAt("2026-12-11T08:00:00.000Z"), 0);
  // 17:30 local is the close: that empty candle is not stored.
  assert.equal(volumeAt("2026-12-11T16:30:00.000Z"), undefined);
});

test("reads a newly listed company with a short history", () => {
  const sample = loadSample("ant-1h-first-days.json");
  const candles = readYahooChart("anthropic", "1h", sample, later);
  assert.ok(candles.length > 0 && candles.length < sample.quotes.length);
});

test("labels a daily candle with the trading date", () => {
  const candles = readYahooChart("nvidia", "1d", loadSample("nvda-1d.json"), later);
  assert.deepEqual(candles.map(candle => candle.startAt),
    ["2026-12-09T00:00:00.000Z", "2026-12-10T00:00:00.000Z", "2026-12-11T00:00:00.000Z"]);
});

test("takes the daily date from the exchange time zone, not from the UTC clock", () => {
  const tokyo = { meta: { exchangeTimezoneName: "Asia/Tokyo" }, quotes: [quote("2026-12-09T15:00:00.000Z")] };
  assert.equal(readYahooChart("acme", "1d", tokyo, later)[0]?.startAt, "2026-12-10T00:00:00.000Z");
});

test("never keeps today's daily candle", () => {
  const stillTodayInNewYork = new Date("2026-12-11T03:00:00.000Z");
  assert.deepEqual(read([quote("2026-12-10T14:30:00.000Z")], "1d", stillTodayInNewYork), []);
  assert.equal(read([quote("2026-12-10T14:30:00.000Z")], "1d").length, 1);
});

test("drops an hourly candle until one hour has passed", () => {
  const quotes = [quote("2026-12-10T14:30:00.000Z")];
  assert.equal(read(quotes, "1h", new Date("2026-12-10T15:29:00.000Z")).length, 0);
  assert.equal(read(quotes, "1h", new Date("2026-12-10T15:30:00.000Z")).length, 1);
});

test("drops candles outside the trading hours Yahoo gives", () => {
  assert.equal(read([quote("2026-12-10T13:30:00.000Z"), quote("2026-12-10T21:00:00.000Z")]).length, 0);
});

test("drops candles with a missing price or volume", () => {
  const holes = [quote("2026-12-10T14:30:00.000Z", { open: null }), quote("2026-12-10T15:30:00.000Z", { volume: null }),
    quote("2026-12-10T16:30:00.000Z", { close: undefined }), quote("2026-12-10T17:30:00.000Z", { low: NaN })];
  assert.equal(read(holes).length, 0);
});

test("keeps only the last of two candles with the same start", () => {
  const candles = read([quote("2026-12-10T14:30:00.000Z"), quote("2026-12-10T14:30:00.000Z", { volume: 200 })]);
  assert.deepEqual(candles.map(candle => candle.volume), [200]);
});

test("fails the whole company on a broken value", () => {
  for (const changes of [{ open: 0 }, { high: 8 }, { volume: -1 }, { volume: 1.5 }, { close: "11" }]) {
    assert.throws(() => read([quote("2026-12-10T14:30:00.000Z", changes)]), JSON.stringify(changes));
  }
});

test("rejects an answer with a wrong structure and accepts an empty one", () => {
  for (const chart of [null, {}, { meta, quotes: "none" }, { meta: {}, quotes: [quote("2026-12-10T14:30:00.000Z")] },
    { meta: { exchangeTimezoneName: "UTC" }, quotes: [quote("2026-12-10T14:30:00.000Z")] }]) {
    assert.throws(() => readYahooChart("acme", "1h", chart, later), JSON.stringify(chart));
  }
  assert.deepEqual(readYahooChart("acme", "1h", { meta: {}, quotes: [] }, later), []);
});
