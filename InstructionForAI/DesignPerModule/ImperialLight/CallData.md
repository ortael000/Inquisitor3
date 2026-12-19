# CallData (Imperial Light)

Status: Built · Scope: sectors, companies, company market sentiment data rows · Workbook ID: IML-02 · Folder: `frontend/ImperialLight/CallData/`
Module: [Imperial Light](ImperialLight.md)

## Purpose and scope

Functions and TanStack Query hooks that request data from MainApp with filters. The API and its parameters are described in [API calls](ApiCalls.md).

## Inputs, outputs, and types

| Function | Input | Output |
| --- | --- | --- |
| `fetchSectors(signal?)` | None. | `Promise<Sector[]>` |
| `fetchCompanies(signal?)` | None. | `Promise<Company[]>` |
| `fetchCompanyMarketSentimentDataRows(companyId, range, signal?)` | `string`, `DateRangeType` | `Promise<CompanyMarketSentimentDataRow[]>`, newest first |
| `collectRowsInSlices(fetchSlice, range, limit)` | A function that fetches one slice, `DateRangeType`, a whole number | `Promise<CompanyMarketSentimentDataRow[]>` |
| `buildDateRange(days)` | `DayRangeType` | `DateRangeType` |
| `buildDefaultDays(today)` | `Date` | `DayRangeType` |
| `useSectors()`, `useCompanies()` | None. | TanStack `UseQueryResult` of the lists |
| `useCompanyMarketSentimentDataRows(companyId, days)` | `string \| null`, `DayRangeType` | `UseQueryResult<CompanyMarketSentimentDataRow[]>` |

`DateRangeType` is `{ from, to }`, UTC timestamps in `YYYY-MM-DDTHH:mm:ss.sssZ` format. `DayRangeType` is `{ startDate, endDate }` as `YYYY-MM-DD`. Both are in `types/explorerTypes.ts`. Results use the GlobalType (SHR-01) types through `import type`. All lists come from MainApp, never from Shared's values.

## Logic and behavior

- `getJson` sends one GET through `config/api.ts` and returns the body as `unknown`. A non-2xx answer throws an `Error` with the API's `error` text, or `HTTP <status>`. Each fetch function checks the shape of the data before returning it.
- `buildDateRange` sends the start day at 00:00 UTC (inclusive) and the day after the end day at 00:00 UTC (exclusive), so the end day is included. It throws when a day is malformed or the start is after the end. `buildDefaultDays` returns today as the end day and the fixed day 2026-12-01 as the start day (a fixed start will drift as time passes; before that date the start is today, so the range stays valid).
- `fetchCompanyMarketSentimentDataRows` asks for `limit=50000`. The API cuts a result at the limit without telling the caller, so a slice that returns exactly 50,000 rows is split in two halves at the middle of its range, both halves are fetched, and the results are joined, newest first. The halves do not overlap because `from` is inclusive and `to` is exclusive. A slice of one hour or less that is still full throws an error, which stops an endless loop. A normal request makes one call. One company has about 1,800 rows a year, so the split is a safety net.
- `useCompanyMarketSentimentDataRows` stays idle while no company is picked or the days are not a valid range. The query key is the company and the two days, so going back to a picked company is served from the cache.

## Dependencies

- Calls: The Emperor MainApp (EMP-01) through its local API for all data, including the company and sector lists.
- Uses: GlobalType (SHR-01), through type-only imports.

## Verification

Strict type checking and automated tests: day ranges (end day kept, month and year rollover, invalid input, defaults), and the slicing (one call when under the limit, all 7 mocked rows returned once and newest first with a limit of 3, an error for a full one-hour slice). Against a mock API, the lists and rows load. Not yet checked against the real MainApp.

## Open decisions

- Whether the API should tell the caller that a result was cut, for example with a header. Not built.
