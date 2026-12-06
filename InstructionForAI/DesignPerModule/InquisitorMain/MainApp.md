# MainApp (Inquisitor Main)

Status: In design · Workbook ID: MAIN-01 · Proposed folder: `backend/InquisitorMain/MainApp/`
Module: [Inquisitor Main](InquisitorMain.md)

## Purpose and scope

Starts the application and serves the stored results and every shared list to Imperial Light through a small local API over HTTP.

## Inputs, outputs, and types

Open. Agreed direction: Imperial Light gets every list through this API, including the company list (`COMPANIES`), the sector list (`SECTORS`), and the sentiment ratings (`SENTIMENTS`), as well as the stored results. Proposed endpoints, not yet validated: `GET /api/companies`, `GET /api/sectors`, `GET /api/sentiments`, and `GET /api/sentiment-results` with the `SentimentResultFilters` fields, including the required start and end dates, as query parameters.

## Logic and behavior

Open. The API reads stored results from Librarium and the lists from Shared, and never lets Imperial Light read Librarium directly, which keeps the module independence rule.

## Dependencies

- Calls: Librarium Communication (LIB-03) to read data.
- Reads: Value List (SHR-02) and GlobalType (SHR-01), to serve the company, sector, and sentiment lists.
- Serves: Imperial Light CallData (IML-02) through the local API.

## Verification

Open.

## Open decisions

- The endpoints, their filters, and the response types.
