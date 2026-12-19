// Tests that an hourly candle start maps to the trading date of its exchange.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMPANIES } from "../../ValueList/Companies.ts";
import { EXCHANGE_TIME_ZONES } from "../../ValueList/ExchangeTimeZones.ts";
import { tradingDate } from "../tradingDate.ts";

test("uses the New York date for a US exchange", () => {
  assert.equal(tradingDate("2026-12-11T14:30:00.000Z", "XNYS"), "2026-12-11T00:00:00.000Z");
  // 02:00 UTC is still the evening of the day before in New York.
  assert.equal(tradingDate("2026-12-11T02:00:00.000Z", "XNAS"), "2026-12-10T00:00:00.000Z");
});

test("uses the local date of a European exchange", () => {
  assert.equal(tradingDate("2026-12-10T23:30:00.000Z", "XETR"), "2026-12-11T00:00:00.000Z");
  assert.equal(tradingDate("2026-12-10T08:00:00.000Z", "XLON"), "2026-12-10T00:00:00.000Z");
});

test("follows the daylight saving change", () => {
  // New York is UTC-4 in July and UTC-5 in December.
  assert.equal(tradingDate("2026-07-05T03:30:00.000Z", "XNYS"), "2026-07-04T00:00:00.000Z");
  assert.equal(tradingDate("2026-12-05T04:30:00.000Z", "XNYS"), "2026-12-04T00:00:00.000Z");
  assert.equal(tradingDate("2026-12-05T05:30:00.000Z", "XNYS"), "2026-12-05T00:00:00.000Z");
});

test("rejects an invalid timestamp and an unknown exchange", () => {
  assert.throws(() => tradingDate("2026-12-10", "XNYS"), RangeError);
  assert.throws(() => tradingDate("2026-12-10T10:00:00.000Z", "XXXX"), RangeError);
  assert.throws(() => tradingDate("2026-12-10T10:00:00.000Z", "constructor"), RangeError);
});

test("every company's exchange has a time zone", () => {
  for (const { companyId, exchange } of COMPANIES) {
    assert.ok(Object.hasOwn(EXCHANGE_TIME_ZONES, exchange), `${companyId}: ${exchange}`);
  }
});
