# MainApp (The Emperor)

Status: Tested · Scope: sentiment results and global analysis rows · Workbook ID: EMP-01 · Folder: `backend/TheEmperor/MainApp/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Serves stored sentiment results, global analysis rows, companies, and sectors through a local HTTP API for Imperial Light and local callers.

## Inputs, outputs, and types

Five read-only routes, all GET:

- `/api/health` returns `{ "status": "ok" }`.
- `/api/companies` returns the Shared `Company[]` list. `/api/sectors` returns the Shared `Sector[]` list.
- `/api/sentiment-results` takes [`SentimentResultFilters`](../Shared/GlobalType.md#analysis-result-types) as query parameters and returns a JSON `SentimentResult[]` with status 200.
- `/api/global-analysis-rows` takes [`GlobalAnalysisRowFilters`](../Shared/GlobalType.md#global-analysis-row-types) (`companyId`, `sector`, `from`, `to`, `latest`, `limit`) and returns a JSON `GlobalAnalysisRow[]`, newest candle first, with nullable `sentiment1d`, `sentiment3d`, and `sentiment14d` scores. `from` and `to` filter the candle time (`startAt`) and are required unless `latest=true`, which returns the newest candle of each company. `limit` works as below. Any other filter returns 400.

For `/api/sentiment-results`:

- `from` and `to` are UTC timestamps, required unless `latest=true`, in `YYYY-MM-DDTHH:mm:ss.sssZ` format. They filter the analysis run time (`runAt`) with an inclusive start and exclusive end. The start must precede the end.
- `latest=true` returns only the newest row per company and window, after the other filters apply.
- `limit` is a positive whole number, default 1000 and at most 5000 (50000 on `/api/global-analysis-rows`), so a response is never unbounded.
- `sector` is an optional `Sector` from Shared. `companyId` and `promptId` are optional nonblank strings. `windowDays` is an optional positive whole number. All supplied filters must match.
- Errors return a JSON object with an `error` string.

## Logic and behavior

The API initializes the Librarium schema at startup, before listening. [`Server.ts`](../../../backend/TheEmperor/MainApp/Server.ts) listens on `HOST:PORT` (default `127.0.0.1:3000`) and calls `findSentimentResults` and `findGlobalAnalysisRows` against the same SQLite path the research scripts use. Both read `HOST`, `PORT`, and `DATA_DIR` through [`emperorConfig.ts`](../../../backend/TheEmperor/Config/emperorConfig.ts); the database is `librarium.sqlite` in `DATA_DIR` (default `backend/Librarium/Database`). Its `createMainAppServer(databasePath: string): Server` function returns a Node HTTP server before it starts listening, so verification can supply a disposable database.

The response is ordered newest first, with an empty array when nothing matches. Unknown, repeated, missing required, or invalid parameters return 400. An unknown path returns 404, and a method other than GET or OPTIONS returns 405. Requests from `http://localhost` or `http://127.0.0.1` on any port get CORS headers, and OPTIONS returns 204. A failed database read returns 500 and logs the cause locally.

## Dependencies

- Calls: Librarium initialization (LIB-02) at startup and Librarium Communication (LIB-03) to read data.
- Uses: Value List (SHR-02) for sector validation and GlobalType (SHR-01) for the request and response types.
- Serves: Imperial Light CallData (IML-02) through the local API.

## Verification

Verified on 2026-12-10 with Node.js 26.14.0. Strict TypeScript checking passed.

- A disposable SQLite database with seven seeded results passed 19 direct HTTP checks. Coverage included both sectors, omission of the sector filter, combined company, prompt, and window filters, ordering, both time boundaries, empty results, invalid parameters, and the 404, 405, and 500 responses.
- The README example returned HTTP 200 and 51 matching Nasdaq AI records from the project database. Each returned record matched the requested sector and time range.
- The default npm test command discovered zero test files. The HTTP checks ran separately using Node and a temporary database.
- The hardware integration check retrieved 40 saved results using `sector=semiconductors-hardware&latest=true`. Adding `companyId` for any of the four dual members returned both default windows under the requested sector. The company and sector routes returned the Shared lists.
- The defense integration check retrieved all 40 saved results using `sector=defense-weapons-us-europe&latest=true`. Adding `companyId=saab&windowDays=14` returned the requested assessment.
- A disposable SQLite database verified that `/api/global-analysis-rows` returns the merged fields, requires a date range without `latest=true`, and serves the renamed route alongside the sentiment results route.
- An offline HTTP check retrieved a saved 1-day result with `windowDays=1` and verified independent `sentiment1d`, `sentiment3d`, and `sentiment14d` scores in an hourly row.

## Open decisions

- A sentiment list endpoint and its response contract.
- Full verification of the response caps and CORS behavior remains open.
