# Helpers (Shared)

Status: Built · Scope: `tradingDate` and `latestTimestamp` Tested · Folder: `backend/Shared/Helpers/`
Module: [Shared](Shared.md)

## Purpose and scope

Holds the pure functions that more than one module needs, so each is defined once. `valueChecks.ts` holds the value checks. [`tradingDate.ts`](../../../backend/Shared/Helpers/tradingDate.ts) holds the date helper.

## Inputs, outputs, and types

Each function takes `unknown` and is a type guard.

| Export | True when |
| --- | --- |
| `isRecord(value)` | The value is a non-null, non-array object. Narrows to `Record<string, unknown>`. |
| `isUtcTimestamp(value)` | The value is a string in `Date.toISOString()` format (`YYYY-MM-DDTHH:mm:ss.sssZ`) that round-trips to the same instant. |
| `isPositiveWholeNumber(value)` | The value is a safe integer greater than zero. |

`latestTimestamp(timestamps: readonly string[]): string` returns the latest of UTC timestamps in `Date.toISOString()` format. It throws a `RangeError` for an empty list or a timestamp that fails `isUtcTimestamp`. Daily news sentiment uses it for `latestCollectedAt` (in the Auspex call and in the Librarium finder). Tests: [`latestTimestamp.test.ts`](../../../backend/Shared/Helpers/tests/latestTimestamp.test.ts).

`tradingDate(startAt: string, exchange: string): string` takes the UTC start of an hourly candle and an exchange code, and returns the trading-date label of that candle: the calendar date at the exchange's time zone (from `EXCHANGE_TIME_ZONES`), written `YYYY-MM-DDT00:00:00.000Z`. That is the same label a `1d` candle uses as `startAt`, so a daily candle is found by simple equality. It uses `Intl.DateTimeFormat`, so it needs no Node-only code. It throws a `RangeError` for an invalid timestamp or an exchange missing from `EXCHANGE_TIME_ZONES`. For example, `2026-12-11T14:30:00.000Z` at `XNYS` gives `2026-12-11T00:00:00.000Z`, and `2026-12-11T02:00:00.000Z` at `XNYS` gives `2026-12-10T00:00:00.000Z`.

## Dependencies

- Uses: `EXCHANGE_TIME_ZONES` from Value List (for `tradingDate` only). Used by Auspex (Helpers, Global functions) and Librarium (Communication).

## Verification

Strict TypeScript checking. Tests are deferred for the value checks. [`tradingDate.test.ts`](../../../backend/Shared/Helpers/tests/tradingDate.test.ts) covers a New York hour before and after midnight UTC, a European exchange, a daylight saving change, an invalid timestamp, an unknown exchange, and every company's exchange having a time zone.
