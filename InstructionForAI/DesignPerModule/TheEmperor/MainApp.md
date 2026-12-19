# MainApp (The Emperor)

Status: Tested · Scope: sentiment results and company market sentiment data rows · Workbook ID: EMP-01 · Folder: `backend/TheEmperor/MainApp/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Serves stored sentiment results, company market sentiment data rows, companies, and sectors through a local HTTP API for Imperial Light and local callers.

## Inputs, outputs, and types

Five read-only routes, all GET:

- `/api/health` returns `{ "status": "ok" }`.
- `/api/companies` returns the Shared `Company[]` list. `/api/sectors` returns the Shared `Sector[]` list.
- `/api/sentiment-results` takes [`CompanySentimentBasicResultFilters`](../Shared/GlobalType.md#analysis-result-types) as query parameters and returns a JSON `CompanySentimentBasicResult[]` with status 200.
- `/api/company-market-sentiment-data-rows` takes [`CompanyMarketSentimentDataRowFilters`](../Shared/GlobalType.md#company-market-sentiment-data-row-types) (`companyId`, `sector`, `from`, `to`, `latest`, `limit`) and returns a JSON `CompanyMarketSentimentDataRow[]`, newest candle first, with a nullable `sentimentBasic7d` score. `from` and `to` filter the candle time (`startAt`) and are required unless `latest=true`, which returns the newest candle of each company. `limit` works as below. Any other filter returns 400.

For `/api/sentiment-results`:

- `from` and `to` are UTC timestamps, required unless `latest=true`, in `YYYY-MM-DDTHH:mm:ss.sssZ` format. They filter the analysis run time (`runAt`) with an inclusive start and exclusive end. The start must precede the end.
- `latest=true` returns only the newest row per company and window, after the other filters apply.
- `limit` is a positive whole number, default 1000 and at most 5000 (50000 on `/api/company-market-sentiment-data-rows`), so a response is never unbounded.
- `sector` is an optional `Sector` from Shared. `companyId` and `promptId` are optional nonblank strings. `windowDays` is an optional positive whole number. All supplied filters must match.
- Errors return a JSON object with an `error` string.

## Logic and behavior

The API initializes the Librarium schema at startup, before listening. [`Server.ts`](../../../backend/TheEmperor/MainApp/Server.ts) listens on `HOST:PORT` (default `127.0.0.1:3000`) and calls `findCompanySentimentBasicResult` and `findCompanyMarketSentimentDataRows` against the same SQLite path the research scripts use. Both read `HOST`, `PORT`, and `DATA_DIR` through [`emperorConfig.ts`](../../../backend/TheEmperor/Config/emperorConfig.ts); the database is `librarium.sqlite` in `DATA_DIR` (default `backend/Librarium/Database`). Its `createMainAppServer(databasePath: string): Server` function returns a Node HTTP server before it starts listening, so verification can supply a disposable database.

The response is ordered newest first, with an empty array when nothing matches. Unknown, repeated, missing required, or invalid parameters return 400. An unknown path returns 404, and a method other than GET or OPTIONS returns 405. Requests from `http://localhost` or `http://127.0.0.1` on any port get CORS headers, and OPTIONS returns 204. A failed database read returns 500 and logs the cause locally.

## Dependencies

- Calls: Librarium initialization (LIB-02) at startup and Librarium Communication (LIB-03) to read data.
- Uses: Value List (SHR-02) for sector validation and GlobalType (SHR-01) for the request and response types.
- Serves: Imperial Light CallData (IML-02) through the local API.

## Verification

Strict TypeScript checking. HTTP checks on a disposable SQLite database with seeded results:

- every sector, the sector filter omitted, and combined company, prompt, and window filters;
- ordering, both time boundaries, empty results, invalid parameters, and the 404, 405, and 500 responses;
- `latest=true` per sector, and `companyId` with `windowDays` returning the requested assessment;
- the company and sector routes return the Shared lists;
- `/api/company-market-sentiment-data-rows` returns the merged fields, requires a date range without `latest=true`, and returns the `sentimentBasic7d` score.

## Open decisions

- A sentiment list endpoint and its response contract.
- Full verification of the response caps and CORS behavior remains open.
