# CallData (Imperial Light)

Status: In design · Workbook ID: IML-02 · Proposed folder: `frontend/ImperialLight/CallData/`
Module: [Imperial Light](ImperialLight.md)

## Purpose and scope

Functions that request data with filters, such as company, sector, period, or prompt.

## Inputs, outputs, and types

Open. Results use GlobalType (SHR-01) types. Agreed so far: every data request sends a start and an end date, because Librarium requires both. By default the end date is today and the start date is one year earlier, and the user can change them. All lists, including companies, sectors, and sentiment ratings, come from MainApp, never from Shared's values. Imperial Light imports only type names from `backend/Shared` with `import type`, so no backend code reaches the browser. Its build tool may need a setting that allows type imports from outside `frontend/`.

## Logic and behavior

Open.

## Dependencies

- Calls: Inquisitor Main MainApp (MAIN-01) through its local API for all data, including the company, sector, and sentiment lists.
- Uses: GlobalType (SHR-01), through type-only imports.

## Verification

Open.

## Open decisions

- The request functions, their filters, and their result types, once the MainApp endpoints are validated.
