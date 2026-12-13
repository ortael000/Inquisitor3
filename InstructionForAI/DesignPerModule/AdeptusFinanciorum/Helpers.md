# Helpers (Adeptus Financiorum)

Status: Tested · Workbook ID: ADF-05 · Folder: `backend/AdeptusFinanciorum/Helpers/`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

Check Yahoo's chart answer and turn it into candles. File: `readYahooChart.ts`. The Yahoo symbol comes from [`Company.yahooSymbol`](../Shared/ValueList.md#yahoo-symbols), so no symbol helper is needed.

## Inputs, outputs, and types

`readYahooChart(companyId: string, interval: CandleInterval, chart: unknown, now: Date): Candle[]`. The types are [Shared candle types](../Shared/GlobalType.md#candle-types).

## Logic and behavior

The answer is treated as `unknown` and checked. A structurally wrong answer (not an object, quotes or exchange time zone missing, wrong types) throws.

`startAt` depends on the interval:

- `1h`: the real start as a UTC string.
- `1d`: the [date label](../Shared/GlobalType.md#candle-types) `YYYY-MM-DDT00:00:00.000Z`. The date is the trading date in the exchange's time zone, taken from the time zone in Yahoo's chart `meta`, not from the UTC clock. It stays the same across summer and winter time.

Regular trading hours and the closing candle are recognised from `meta.tradingPeriods`, never from fixed UTC hours. It lists the start and end of each trading day, including half days, as seconds since 1970. An hourly candle is kept only when it starts at or after the start of its day and before the end; the empty candle Yahoo adds at the close starts exactly at the end. An hourly answer with quotes but no trading periods is rejected; an answer with no quotes gives no candles.

These candles are dropped silently, without an error:

1. Any of `open`, `high`, `low`, or `close` is missing, null, or not a number (`NaN`).
2. `volume` is missing or null.
3. The candle may still be open: for `1h`, its start plus one hour is later than `now` (so the last US half-hour candle, 15:30–16:00, appears about 30 minutes late, which is harmless); for `1d`, its trading date is today's date in the exchange's time zone (the next run stores it).
4. The extra zero-volume candle Yahoo adds at market close, and any candle outside regular trading hours.

A zero volume alone is not a reason to drop a candle: the first European candle of a day often shows 0.

Candles with the same `startAt` are then reduced to one, keeping the last, so a duplicate can never reach the table.

A candle that has prices but breaks the value rules (a price of 0 or less, `high` below `low`, a volume that is negative or not a whole number) makes the whole company fail with a clear error. One bad candle then never rolls back the whole database batch, and a Yahoo change stays visible.

## Dependencies

- Uses: GlobalType (SHR-01).
- Used by: Call functions (ADF-01).

## Verification

Offline tests with saved sample Yahoo answers, including the known traps: a null candle, the zero-volume closing candle, an open candle, a European first hour with volume 0, a short history (Anthropic), duplicate candles, a daily candle whose UTC date differs from its exchange date, today's daily candle, and a half trading day. No test assumes a fixed number of candles per day. The tests are in [`readYahooChart.test.ts`](../../../backend/AdeptusFinanciorum/Helpers/readYahooChart.test.ts), with small real answers in `samples/`; cases Yahoo did not produce (duplicates, broken values, a date that differs from UTC) are made up inside the test. All passed on 2026-12-12. Each value rule that fails a company, and a structurally wrong answer.

## Open decisions

- None.

## Observed in Yahoo's answers (2026-12-12)

- A daily candle is stamped with the session opening (09:30 in New York, 09:00 in Europe).
- A date in the answer is a `Date`; a saved sample holds it as text. Both are accepted.
- On some German holidays with trading, Yahoo reports longer hours (08:00–20:00); the extra candles are empty and dropped.
- Split adjustment of hourly prices was not verified.
