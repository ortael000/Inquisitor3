# MainApp (The Emperor)

Status: Tested · Scope: sentiment results · Workbook ID: EMP-01 · Folder: `backend/TheEmperor/MainApp/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Serves stored sentiment results through a local HTTP API for Imperial Light and local callers.

## Inputs, outputs, and types

`GET /api/sentiment-results` takes [`SentimentResultFilters`](../Shared/GlobalType.md#analysis-result-types) as query parameters and returns a JSON `SentimentResult[]` with status 200.

- `from` and `to` are required UTC timestamps in `YYYY-MM-DDTHH:mm:ss.sssZ` format. They filter the analysis run time (`runAt`) with an inclusive start and exclusive end. The start must precede the end.
- `sector` is an optional `Sector` from Shared. `companyId` and `promptId` are optional nonblank strings. `windowDays` is an optional positive whole number. All supplied filters must match.
- Errors return a JSON object with an `error` string.

## Logic and behavior

[`Server.ts`](../../../backend/TheEmperor/MainApp/Server.ts) listens on `127.0.0.1:3000` and calls `findSentimentResults` against the same SQLite path the research scripts use. Its `createSentimentServer(databasePath: string): Server` function returns a Node HTTP server before it starts listening, so verification can supply a disposable database.

The response is ordered newest first, with an empty array when nothing matches. Unknown, repeated, missing required, or invalid parameters return 400. An unknown path returns 404, and a method other than GET on the results route returns 405. A failed database read returns 500 and logs the cause locally.

## Dependencies

- Calls: Librarium Communication (LIB-03) to read data.
- Uses: Value List (SHR-02) for sector validation and GlobalType (SHR-01) for the request and response types.
- Serves: Imperial Light CallData (IML-02) through the local API.

## Verification

Verified on 2026-12-10 with Node.js 26.14.0. Strict TypeScript checking passed.

- A disposable SQLite database with seven seeded results passed 19 direct HTTP checks. Coverage included both sectors, omission of the sector filter, combined company, prompt, and window filters, ordering, both time boundaries, empty results, invalid parameters, and the 404, 405, and 500 responses.
- The README example returned HTTP 200 and 51 matching Nasdaq AI records from the project database. Each returned record matched the requested sector and time range.
- The default npm test command discovered zero test files. The HTTP checks ran separately using Node and a temporary database.

## Open decisions

- The planned company, sector, and sentiment list endpoints and their response contracts.
