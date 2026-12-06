# Global functions (Adeptus Financiorum)

Status: In design · Workbook ID: ADF-02 · Proposed folder: `backend/AdeptusFinanciorum/GlobalFunctions/`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

Run the market data collection for a list of companies. Public entry point of the module.

## Inputs, outputs, and types

Open.

## Logic and behavior

Open.

## Dependencies

- Calls: Call functions (ADF-01).
- Uses: GlobalType (SHR-01).
- Called by: Scripts (MAIN-02), which pass the companies.

## Verification

Open.

## Open decisions

- Collection schedule and who starts it.
- Whether a failure stops the whole run or only skips that company.
