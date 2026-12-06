# Call functions (Adeptus Financiorum)

Status: In design · Workbook ID: ADF-01 · Proposed folder: `backend/AdeptusFinanciorum/CallFunctions/`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

Fetch market data for one company from the market data API and verify it.

## Inputs, outputs, and types

Open.

## Logic and behavior

Open.

## Dependencies

- Uses: TypeFinanciorum (ADF-03), EnvVariable (ADF-04), and GlobalType (SHR-01).
- External: the market data API (open).

## Verification

Open.

## Open decisions

- Market data source.
- Data to collect: prices and volumes, and their frequency (hourly, daily).
- Behavior on an API error or missing data.
