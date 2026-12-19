# Exported Functions (Auspex)

Status: Tested | Scope: company batch, news collection of one company, and the sentiment calls | Workbook ID: AUS-06 | File: `backend/Auspex/index.ts`
Module: [Auspex](Auspex.md)

## Purpose and scope

The public entry point of Auspex for The Emperor. It re-exports [`batchCompanyAnalysis`](GlobalFunctions.md#run-a-company-batch), [`buildCompanyNewsCollection`](GlobalFunctions.md#collect-the-news-of-one-company), the calls `callCompanySentimentBasic` and `callCompanySentimentNews` ([Call functions](CallFunctions.md)), `assertDateRange`, and `validateFullText` for the cleanup of stored texts ([Helpers](Helpers.md)).

## Inputs, outputs, and types

See [Global functions](GlobalFunctions.md) and [Call functions](CallFunctions.md) for the contracts.

## Logic and behavior

The Emperor chooses the companies, picks the call for the analysis it wants, and runs it through `batchCompanyAnalysis`. Adding a sector needs no new export.

## Dependencies

- Re-exports [Global functions](GlobalFunctions.md) (AUS-02), [Call functions](CallFunctions.md) (AUS-01), and helpers (AUS-04).
- Uses [GlobalType](../Shared/GlobalType.md#analysis-result-types) (SHR-01) for the result type.

## Verification

Strict TypeScript checking, the [batch verification](GlobalFunctions.md#verification), and the Emperor script tests cover the exports.
