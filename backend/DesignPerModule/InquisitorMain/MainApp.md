# MainApp (Inquisitor Main)

Status: In design · Workbook ID: MAIN-01 · Proposed folder: `InquisitorMain/MainApp/`
Module: [Inquisitor Main](InquisitorMain.md)

## Purpose and scope

Starts the application and exposes the stored data and the company list to Imperial Light.

## Inputs, outputs, and types

Open.

## Logic and behavior

Open. Depends on how Imperial Light gets its data. The recommended option is a small local API that reads from Librarium.

## Dependencies

- Calls: Librarium Communication (LIB-03) to read data.
- Reads: Value List (SHR-02), to serve the company list.
- Serves: Imperial Light CallData (IML-02). The access method is open.

## Verification

Open.

## Open decisions

- Local API or direct access to Librarium for Imperial Light.
- If a local API: the endpoints, their filters, and the response types.
