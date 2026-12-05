# CallData (Imperial Light)

Status: In design · Workbook ID: IML-02 · Proposed folder: `ImperialLight/CallData/`
Module: [Imperial Light](ImperialLight.md)

## Purpose and scope

Functions that request data with filters, such as company, sector, period, or prompt.

## Inputs, outputs, and types

Open. Results use GlobalType (SHR-01) types.

## Logic and behavior

Open.

## Dependencies

- Calls: Inquisitor Main MainApp (MAIN-01) for all data, including the company list. The access method is open.
- Uses: GlobalType (SHR-01), through type-only imports.

## Verification

Open.

## Open decisions

- Data access method: local API in Inquisitor Main (recommended) or direct access to Librarium.
