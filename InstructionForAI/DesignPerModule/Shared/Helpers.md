# Helpers (Shared)

Status: Built · Scope: `tradingDate`, `latestTimestamp`, and `selectCompanyFromSector` Tested · Folder: `backend/Shared/Helpers/`
Module: [Shared](Shared.md)

## Purpose and scope

Holds the pure functions that more than one module needs, so each is defined once. `valueChecks.ts` holds the value checks. [`selectCompanyFromSector.ts`](../../../backend/Shared/Helpers/selectCompanyFromSector.ts) chooses companies by sector name. [`tradingDate.ts`](../../../backend/Shared/Helpers/tradingDate.ts) holds the date helper.

## Inputs, outputs, and types

The value checks take `unknown` and are type guards.

| Export | True when |
| --- | --- |
| `isRecord(value)` | The value is a non-null, non-array object. Narrows to `Record<string, unknown>`. |
| `isUtcTimestamp(value)` | The value is a string in `Date.toISOString()` format (`YYYY-MM-DDTHH:mm:ss.sssZ`) that round-trips to the same instant. |
| `isPositiveWholeNumber(value)` | The value is a safe integer greater than zero. |

`selectCompanyFromSector(sectorName: string): readonly Company[]` returns, for `all`, every company once with its own sector. For a sector in `SECTORS` it returns the companies of that sector (`isCompanyInSector`), each with `sector` set to it. Any other name throws an error that lists the valid names. Tests: [`selectCompanyFromSector.test.ts`](../../../backend/Shared/Helpers/tests/selectCompanyFromSector.test.ts).

`latestTimestamp(timestamps: readonly string[]): string` returns the latest of UTC timestamps in `Date.toISOString()` format. It throws a `RangeError` for an empty list or a timestamp that fails `isUtcTimestamp`. Daily news sentiment uses it for `latestCollectedAt` (in the Auspex call and in the Librarium finder) and for `latestPublishedAt` (in the Auspex call). Tests: [`latestTimestamp.test.ts`](../../../backend/Shared/Helpers/tests/latestTimestamp.test.ts).

`tradingDate(startAt: string, exchange: string): string` takes the UTC start of an hourly candle and an exchange code, and returns the trading-date label of that candle: the calendar date at the exchange's time zone (from `EXCHANGE_TIME_ZONES`), written `YYYY-MM-DDT00:00:00.000Z`. That is the same label a `1d` candle uses as `startAt`, so a daily candle is found by simple equality. It uses `Intl.DateTimeFormat`, so it needs no Node-only code. It throws a `RangeError` for an invalid timestamp or an exchange missing from `EXCHANGE_TIME_ZONES`. For example, `2026-12-11T14:30:00.000Z` at `XNYS` gives `2026-12-11T00:00:00.000Z`, and `2026-12-11T02:00:00.000Z` at `XNYS` gives `2026-12-10T00:00:00.000Z`.

## Dependencies

- Uses: `EXCHANGE_TIME_ZONES` from Value List (for `tradingDate`), and the company and sector lists (for `selectCompanyFromSector`). Used by Auspex (Helpers), Librarium (Communication), and The Emperor (Scripts).

## Verification

Strict TypeScript checking. Tests are deferred for the value checks. [`tradingDate.test.ts`](../../../backend/Shared/Helpers/tests/tradingDate.test.ts) covers a New York hour before and after midnight UTC, a European exchange, a daylight saving change, an invalid timestamp, an unknown exchange, and every company's exchange having a time zone.
