# Global functions (Auspex)

Status: Tested | Scope: company batching and the news collection of one company, tested with mocks | Workbook ID: AUS-02 | Folder: `backend/Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Auspex does not choose companies. It receives items that each carry a company, chosen by The Emperor, and runs one call per item.

## Run a company batch

[`batchCompanyAnalysis`](../../../backend/Auspex/GlobalFunctions/batchCompanyAnalysis.ts) is the one batch for every kind of analysis: sentiment basic, sentiment news, and news collection.

| Argument | Type | Contract |
| --- | --- | --- |
| `items` | `readonly TItem[]`, `TItem extends { company: Company }` | One call per item. |
| `callItem` | `(item: TItem) => Promise<TOutcome>` | The call of the analysis. It reports its own failures in its outcome. |
| `onOutcome` | `(outcome, item) => void \| Promise<void>`, optional | Runs as soon as an item is done, for saving and logging. |

It returns `Promise<TOutcome[]>`: what `callItem` returned, in input order. Items run in groups of `DEEPSEEK_GROUP_SIZE` (default 5) with `Promise.all`, and each group is waited for before the next. If `callItem` throws, the company ID and reason are logged and the item is left out of the result. If `onOutcome` throws, this is logged too. Neither stops the other items. Retries and the deadline stay in the DeepSeek call.

## Collect the news of one company

[`buildCompanyNewsCollection(company, dateFrom, dateTo)`](../../../backend/Auspex/GlobalFunctions/buildCompanyNewsCollection.ts) returns `Promise<CompanyNewsCollectionResult>` and never throws. The caller checks the date range first with `assertDateRange`. It uses the prompt `<company.sector>.news` and fetches at most five pages at once. The steps are call, clean, then full text, with the [news helpers](NewsHelpers.md). A date declared by the page replaces DeepSeek's `publishedAt` and `publishedPrecision`. The date range is then checked again, and an item outside it is dropped and counted in `rejectedDateCount`. A difference of more than one day (by calendar date when either is a date only) is counted in `dateMismatchCount`. A failed company returns `ok: false` with no items. A failed page fetch leaves `fullText` empty and does not fail the company. `flaggedTexts` lists the stored texts that share little with their summary.

## Dependencies

- Calls: [Call functions](CallFunctions.md) (AUS-01) for the news of a company. The batch itself receives its call as an argument.
- Uses: [GlobalType](../Shared/GlobalType.md) (SHR-01) for the company and news types, and the [news helpers](NewsHelpers.md).

## Verification

Without a provider: the next group waits for the running one, the order is kept, a thrown call is logged and skipped, and a throwing `onOutcome` does not stop the run. With a fake DeepSeek: a failed company returns `ok: false`, a failed page fetch does not fail a company, and the page date wins over the given one.
