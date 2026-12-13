# Exported Functions (Auspex)

Status: Tested | Workbook ID: AUS-06 | File: `backend/Auspex/index.ts`
Module: [Auspex](Auspex.md)

## Purpose and scope

The public entry point of Auspex for The Emperor. It re-exports [`runSentimentBatch`](GlobalFunctions.md); there is one function for every sector, so adding a sector needs no new export.

## Inputs, outputs, and types

`runSentimentBatch(sector: Sector, windowsDays?)` returns `Promise<SentimentResult[]>`. The prompt identifier is derived as `${sector}.sentiment`. See [Global functions](GlobalFunctions.md) for the full contract.

## Logic and behavior

The batch applies the shared default windows of 1, 3, and 14 days and controls concurrency. It returns the successful results, which may be an empty array.

## Dependencies

- Calls [Global functions](GlobalFunctions.md) (AUS-02).
- Uses [GlobalType](../Shared/GlobalType.md#analysis-result-types) (SHR-01) for the result type.

## Verification

Strict TypeScript checking and the [three-window offline check](GlobalFunctions.md#verification) exercised the public batch export.
