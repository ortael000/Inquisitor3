# EnvVariable (Adeptus Financiorum)

Status: In design · Workbook ID: ADF-04 · Proposed folder: `backend/AdeptusFinanciorum/EnvVariable/`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

Loads and checks configuration such as the market data API key. Values live in an uncommitted `.env` file and are never written to the repository.

## Inputs, outputs, and types

Open.

## Logic and behavior

Open.

## Dependencies

- Used by: Call functions (ADF-01).

## Verification

Open.

## Open decisions

- The list of variables, which depends on the market data source.
- Behavior when a required variable is missing.
