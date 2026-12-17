# Global functions (Auspex)

Status: Tested | Scope: DeepSeek sentiment batching and news collection | Workbook ID: AUS-02 | Folder: `backend/Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

[runSentimentBatch](../../../backend/Auspex/GlobalFunctions/runSentimentBatch.ts) runs DeepSeek sentiment analysis once for each company in a sector and each requested search window.

## Inputs, outputs, and types

| Argument | Type | Contract |
| --- | --- | --- |
| `sector` | [`Sector`](../Shared/GlobalType.md#sector-types) | Selects the companies to research. |
| (derived) prompt ID | `string` | Not an argument. The batch uses `${sector}.sentiment`. |
| `windowsDays` | `readonly number[]`, optional | Must contain distinct positive safe integers. Defaults to [1, 3, and 14 days](../Shared/ValueList.md) when omitted. |

Returns `Promise<SentimentResult[]>` using the [shared result type](../Shared/GlobalType.md#analysis-result-types). The array follows the requested window order and, within each window, the Shared company list order. A batch with no successful calls returns an empty array.

[Exported Functions](ExportedFunctions.md) exposes this batch to The Emperor, which supplies the sector.

## Logic and behavior

1. Validate the sector and windows (with the shared `isPositiveWholeNumber` check) before starting any calls.
2. Select eligible companies from the canonical Shared list with `isCompanyInSector(company, sector)`. Send the derived prompt ID with each company so the same company can be assessed for each eligible sector.
3. For each window, start the next group of companies (5 by default, set by `DEEPSEEK_GROUP_SIZE`) together with `Promise.all`. Wait for the group to finish before starting the next one.
4. Append each result whose call reports success and log the cumulative count after each append. Log the sector, company ID, window, and reason for each failed call to standard error. Continue through all groups and windows. The core call owns response validation and provider retries.

## Run a news batch

[`runNewsBatch`](../../../backend/Auspex/GlobalFunctions/runNewsBatch.ts) takes `companies: readonly Company[]`, `dateFrom`, and `dateTo`, an optional `onCollection` callback, and returns `Promise<NewsCollection[]>`. Without a callback the list has one entry per company in the given order. With it, each collection is handed over as soon as its company is done, the returned list is empty, and an error thrown by the callback is logged without stopping the other companies. It rejects a bad date range before any call. Each company uses the prompt `<company.sector>.news`. Companies run in groups of `DEEPSEEK_GROUP_SIZE` (default 5), and each company fetches at most five pages at once. The steps are call, clean, then full text. A date declared by the page replaces DeepSeek's `publishedAt` and `publishedPrecision`. The date range is then checked again, and an item outside it is dropped and counted in `rejectedDateCount`. A difference of more than one day (by calendar date when either is a date only) is counted in `dateMismatchCount`. A failed company returns `ok: false` with no items. A failed page fetch leaves `fullText` empty and does not fail the company. Tested 2026-12-16. Each collection lists in `flaggedTexts` the stored texts that share little with their summary.

## Dependencies

- Calls: [Call functions](CallFunctions.md) (AUS-01) for each company and window.
- Uses: [GlobalType](../Shared/GlobalType.md) (SHR-01) and [Value List](../Shared/ValueList.md) (SHR-02) for the shared types, companies, sectors, and default windows.

## Verification

The three-window offline check verified 204 mocked DeepSeek requests across all five sectors. Each company received 1-, 3-, and 14-day requests with exact UTC bounds.

The hardware check validated 40 requests across 20 companies and the earlier 3- and 14-day defaults. The four companies that also qualify for Nasdaq IT produced sector-specific results in both runs. The Nasdaq AI, Nasdaq IT, and automotive batches returned 18, 18, and 20 results respectively with mocked DeepSeek.

The defense check returned 40 results across the earlier 3- and 14-day defaults for 20 companies. A custom seven-day batch returned one result per company. The four existing sectors passed with their established counts in the same fixture.

Strict TypeScript checking passed. Offline checks for both sectors returned all 18 results when every call succeeded and the expected 17 results after either an early malformed response or a final HTTP 400. Each batch attempted all 18 calls. When every call returned HTTP 401, the batch returned an empty array. A mismatched prompt and duplicate windows still caused the batch to reject before making a call.
