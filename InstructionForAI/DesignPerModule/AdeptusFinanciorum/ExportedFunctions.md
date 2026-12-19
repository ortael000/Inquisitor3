# Exported Functions (Adeptus Financiorum)

Status: Tested · Workbook ID: ADF-06 · File: `backend/AdeptusFinanciorum/index.ts`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

The public entry point of Adeptus Financiorum for The Emperor. It exports [`batchMarketCandle`](GlobalFunctions.md) and nothing else.

## Inputs, outputs, and types

`batchMarketCandle(requests: readonly CandleRequest[], now?: Date): Promise<RunResult<Candle>>`. See [Global functions](GlobalFunctions.md) for the contract.

## Logic and behavior

Re-export only.

## Dependencies

- Calls: Global functions (ADF-02).
- Uses: GlobalType (SHR-01).

## Verification

Strict TypeScript checking. The batch tests import through this file.

## Open decisions

- None.
