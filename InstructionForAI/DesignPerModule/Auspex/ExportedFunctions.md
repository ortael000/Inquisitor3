# Exported Functions (Auspex)

Status: Tested | Workbook ID: AUS-06 | File: `backend/Auspex/index.ts`
Module: [Auspex](Auspex.md)

## Purpose and scope

The public entry point of Auspex for The Emperor. It re-exports [`runSentimentBatch`](GlobalFunctions.md); there is one function for every sector, so adding a sector needs no new export. It also re-exports [`runNewsBatch`](GlobalFunctions.md#run-a-news-batch), which can hand over each company as soon as it is collected.

## Inputs, outputs, and types

`runSentimentBatch(sector: Sector, windowsDays?)` returns `Promise<SentimentResult[]>`. The prompt identifier is derived as `${sector}.sentiment`. `runNewsBatch(companies: readonly Company[], dateFrom: string, dateTo: string, onCollection?: (collection: NewsCollection) => void | Promise<void>)` returns `Promise<NewsCollection[]>`: one entry per company without the callback, an empty list with it. See [Global functions](GlobalFunctions.md) for the full contract. `validateFullText(text: string, item: { title: string; summaryEn: string; language: string })` is also exported for the cleanup of stored texts; see [Helpers](Helpers.md).

## Logic and behavior

The batch applies the shared default windows of 1, 3, and 14 days and controls concurrency. It returns the successful results, which may be an empty array.

## Dependencies

- Calls [Global functions](GlobalFunctions.md) (AUS-02).
- Uses [GlobalType](../Shared/GlobalType.md#analysis-result-types) (SHR-01) for the result type.

## Verification

Strict TypeScript checking and the [three-window offline check](GlobalFunctions.md#verification) exercised the public batch export.
