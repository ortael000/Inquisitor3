# Global functions (Auspex)

Status: Tested | Scope: DeepSeek sentiment batching and news collection; daily news batch Built (built and tested with mocks, not yet run with the real DeepSeek API) | Workbook ID: AUS-02 | Folder: `backend/Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

[batchCompanySentimentBasic](../../../backend/Auspex/GlobalFunctions/batchCompanySentimentBasic.ts) runs DeepSeek sentiment analysis once for each company in a sector and each requested search window.

## Inputs, outputs, and types

| Argument | Type | Contract |
| --- | --- | --- |
| `sector` | [`Sector`](../Shared/GlobalType.md#sector-types) | Selects the companies to research. |
| (derived) prompt ID | `string` | Not an argument. The batch uses `${sector}.sentiment`. |
| `windowsDays` | `readonly number[]`, optional | Must contain distinct positive safe integers. Defaults to [1, 3, and 14 days](../Shared/ValueList.md) when omitted. |

Returns `Promise<CompanySentimentBasicResult[]>` using the [shared result type](../Shared/GlobalType.md#analysis-result-types). The array follows the requested window order and, within each window, the Shared company list order. A batch with no successful calls returns an empty array.

[Exported Functions](ExportedFunctions.md) exposes this batch to The Emperor, which supplies the sector.

## Logic and behavior

1. Validate the sector and windows (with the shared `isPositiveWholeNumber` check) before starting any calls.
2. Select eligible companies from the canonical Shared list with `isCompanyInSector(company, sector)`. Send the derived prompt ID with each company so the same company can be assessed for each eligible sector.
3. For each window, start the next group of companies (5 by default, set by `DEEPSEEK_GROUP_SIZE`) together with `Promise.all`. Wait for the group to finish before starting the next one.
4. Append each result whose call reports success and log the cumulative count after each append. Log the sector, company ID, window, and reason for each failed call to standard error. Continue through all groups and windows. The core call owns response validation and provider retries.

## Run a news batch

[`batchCompanyNewsCollection`](../../../backend/Auspex/GlobalFunctions/batchCompanyNewsCollection.ts) takes `companies: readonly Company[]`, `dateFrom`, and `dateTo`, an optional `onCollection` callback, and returns `Promise<CompanyNewsCollectionResult[]>`. Without a callback the list has one entry per company in the given order. With it, each collection is handed over as soon as its company is done, the returned list is empty, and an error thrown by the callback is logged without stopping the other companies. It rejects a bad date range before any call. Each company uses the prompt `<company.sector>.news`. Companies run in groups of `DEEPSEEK_GROUP_SIZE` (default 5), and each company fetches at most five pages at once. The steps are call, clean, then full text, with the [news helpers](NewsHelpers.md). A date declared by the page replaces DeepSeek's `publishedAt` and `publishedPrecision`. The date range is then checked again, and an item outside it is dropped and counted in `rejectedDateCount`. A difference of more than one day (by calendar date when either is a date only) is counted in `dateMismatchCount`. A failed company returns `ok: false` with no items. A failed page fetch leaves `fullText` empty and does not fail the company. Each collection lists in `flaggedTexts` the stored texts that share little with their summary.

## Run a daily news batch

[`batchCompanySentimentNews`](../../../backend/Auspex/GlobalFunctions/batchCompanySentimentNews.ts) takes `inputs: readonly CompanySentimentNewsInput[]` and returns `Promise<CompanySentimentNewsResult[]>`, the successful ratings in input order. It starts the next group of company-days (`DEEPSEEK_GROUP_SIZE`, default 5) together with `Promise.all` and waits for it before the next, like the sentiment batch. A failed company-day is logged to standard error with its company and day and skipped; it never stops the others. The Emperor chooses and saves the inputs. See the [daily news call](CallFunctions.md#daily-news-call).

## Dependencies

- Calls: [Call functions](CallFunctions.md) (AUS-01) for each company and window.
- Uses: [GlobalType](../Shared/GlobalType.md) (SHR-01) and [Value List](../Shared/ValueList.md) (SHR-02) for the shared types, companies, sectors, and default windows.

## Verification

With mocked DeepSeek, verify for every sector that each company receives a 7-day request with exact UTC bounds, that a company in two sectors gets sector-specific results, and that a custom window list returns one result per company and window.

Verify that the batch attempts every call, skips a failed call (malformed response or final HTTP 400) and returns the others, returns an empty array when every call fails, and rejects a mismatched prompt or duplicate windows before any call.
