# GlobalType (Shared)

Status: Built · Scope: candle, `Company.yahooSymbol`, company market sentiment data row, news, and call log types Tested; daily news sentiment types Built · Workbook ID: SHR-01 · Folder: `backend/Shared/types/`
Module: [Shared](Shared.md)

The TypeScript declarations in `backend/Shared/types/` are the source of truth for type definitions.

| Subfolder | Responsibility |
| --- | --- |
| `analysis-results/` | Results and filters for individual analyses. It holds the sentiment contract and the common result and runner types. |
| `analysis-datasets/` | The company market sentiment data row and filters for the dataset that joins candles and sentiment. |
| `domain/` | Company, sector, and candle contracts. |
| `news/` | The news item contracts: raw provider output, stored record, and news call details. |
| `workflows/` | Shared batch success and failure contracts, and the generic call log. |

## Types of stored rows

A stored row's columns are described once, in a `..._COLUMNS` constant beside its type: SQL type, whether it accepts null, and rules such as allowed values. The type is derived from it (`TableRow`, in [TableColumnTypes.ts](../../../backend/Shared/types/domain/TableColumnTypes.ts)) and Librarium builds the table from it. This covers `Candle`, `CompanySentimentBasicResult`, `CompanySentimentNewsResult`, `CompanyMarketSentimentDataRow`, `NewsItemStored` (plus `companyIds`), `NewsItemRaw` and `CallLog`. The news item company link has no type; its columns are described in the initializer.

## Type inventory

### Analysis result types

Defined in [CompanySentimentBasicResultTypes.ts](../../../backend/Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts) and owned by Shared. Auspex produces the result, The Emperor passes it to Librarium, and Librarium stores and retrieves it.

`SENTIMENTS` is the single list of approved ratings: `"very-optimistic"`, `"optimistic"`, `"neutral"`, `"pessimistic"`, and `"very-pessimistic"`. `Sentiment`, the rating for a company assessment, is derived from it. Code that checks a rating at runtime imports `SENTIMENTS` and keeps no copy: the Auspex call function, Librarium's read check, and Librarium's table rule. A database file created before a change to the list keeps its old table rule.

`CompanySentimentBasicResult` represents a successful assessment for one company and search window. All fields are required.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Permanent Inquisitor company identifier. |
| `sector` | `Sector` | Sector targeted by the analysis and identified by the validated prompt. A company can have results in more than one sector. |
| `analysisType` | `"company-sentiment-basic"` | Identifies the kind of analysis. |
| `promptId` | `string` | Nonblank identifier of the prompt used, in `<sector>.sentiment` form, for example `"nasdaq-ai.sentiment"`. |
| `provider` | `string` | Provider identifier. The initial provider is `"deepseek"`. |
| `model` | `string` | Nonblank name of the provider model that produced the assessment, for example `"deepseek-flash"`. |
| `runAt` | `string` | UTC timestamp for the analysis run in `YYYY-MM-DDTHH:mm:ss.sssZ` format. |
| `windowDays` | `number` | Positive whole number of days in the search window. |
| `sentiment` | `Sentiment` | Rating assigned by the analysis. |
| `sourceCount` | `number` | Nonnegative whole number of sources counted in the analysis. |
| `rationale` | `string` | Nonblank explanation of the rating. |

The approved `rationale` is nonblank text explaining the rating in two or three sentences. It summarizes the material evidence from the search window and connects it to the company's outlook. If a completed search finds no qualifying evidence, the rationale explains why the rating is neutral and the source count is zero.

`AnalysisResult` collects the supported analysis output types. `CompanySentimentBasicResult` is its only member today. Add each new supported result type as a union member when its contract is defined.

`AnalysisRunner<TResult extends AnalysisResult>` is the shared function type for predefined Auspex analyses called by The Emperor. A runner takes no arguments and returns `Promise<TResult[]>`. The caller selects the supported result type through `TResult`. For example, `AnalysisRunner<CompanySentimentBasicResult>` returns `Promise<CompanySentimentBasicResult[]>`.

The declarations and the `SENTIMENTS` list take no runtime input and have no return value. Verify them with strict TypeScript checking. Code that constructs a result from external data enforces the timestamp, whole-number, and nonblank-text rules at its input boundary.

`CompanySentimentBasicResultFilters` is the query contract used by The Emperor and Librarium. The UTC timestamps `from` and `to` (`string`, same format as `runAt`) are optional. The API requires both unless `latest` is true and caps every response with a limit. `from` is inclusive, `to` is exclusive, and `from` must be earlier than `to` when both are given. The other fields are optional: `companyId` (`string`), `sector` (`Sector`), `promptId` (`string`), `windowDays` (`number`), `latest` (`boolean`, keeps only the newest row per company and window), and `limit` (positive whole `number`). A range wider than the stored data is valid and returns the results that exist.

### Run result types

Defined in [`RunResultTypes.ts`](../../../backend/Shared/types/workflows/RunResultTypes.ts).

- `RunFailure` has two required strings, `companyId` and `reason`. Auspex uses it for the failure outcome of a single provider call.
- `RunResult<T>` defines two required arrays, `results: T[]` and `failures: RunFailure[]`. Its first caller is the Adeptus Financiorum [`batchMarketCandle`](../AdeptusFinanciorum/GlobalFunctions.md). The [Auspex sentiment batch](../Auspex/GlobalFunctions.md#inputs-outputs-and-types) returns its successful outcomes as `Promise<CompanySentimentBasicResult[]>`.

### Candle types

Defined in [CandleTypes.ts](../../../backend/Shared/types/domain/CandleTypes.ts) and owned by Shared. Adeptus Financiorum produces candles, The Emperor passes them to Librarium, and Librarium stores them.

`CANDLE_INTERVALS` is the single list of intervals, `["1h", "1d"]`, and `CandleInterval` is derived from it. Librarium's table rule imports the list. A database file created before a change to the list keeps its old table rule.

`Candle` is the price and volume of one company over one interval. All fields are required. There is no sector field: the sector follows from `companyId` through the company list.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Permanent Inquisitor company identifier. |
| `interval` | `CandleInterval` | `1h` or `1d`. |
| `startAt` | `string` | `YYYY-MM-DDTHH:mm:ss.sssZ` format. For `1h`, the real UTC instant at which the candle starts. For `1d`, a date label: the trading date in the exchange's own time zone, written as `YYYY-MM-DDT00:00:00.000Z`. It means "that trading day", not a real instant, and joining with sentiment by date uses this date. |
| `open`, `high`, `low`, `close` | `number` | Finite and greater than 0, with `high` not below `low`. |
| `volume` | `number` | Whole number, 0 or more. |

`CandleRequest` asks for the candles of one company.

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `company` | `Company` | Yes | Company to fetch. |
| `interval` | `CandleInterval` | Yes | Interval to fetch. |
| `from` | `string` | No | UTC timestamp of the earliest candle start wanted. Without it, or when it is older than 727 days, the module fetches from 727 days back, so the caller never needs to know Yahoo's limits. |

### Company market sentiment data row types

Defined in [CompanyMarketSentimentDataRowTypes.ts](../../../backend/Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts) and owned by Shared. Librarium builds, stores, and reads the rows. The Emperor triggers the refresh and serves the rows through MainApp.

`SENTIMENT_SCORES` is the single map from a rating to its number: `very-pessimistic` is -2, `pessimistic` -1, `neutral` 0, `optimistic` 1, and `very-optimistic` 2. `SentimentScore` is the union `-2 | -1 | 0 | 1 | 2`, derived from it. Librarium's table rule imports the map. A database file created before a change to the map keeps its old table rule.

`CompanyMarketSentimentDataRow` is one company over one 1h candle, with its daily volume and the applicable sentiment scores. All fields are required. The nullable fields contain `null` when their source data is missing.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Permanent Inquisitor company identifier. |
| `interval` | `"1h"` | The candle length. Only `1h` exists today. |
| `startAt` | `string` | Real UTC start of the candle, `YYYY-MM-DDTHH:mm:ss.sssZ` format. |
| `open`, `high`, `low`, `close` | `number` | Copied from the `1h` candle. |
| `volume` | `number` | Volume of the `1h` candle. |
| `volumeDaily` | `number \| null` | Volume of the `1d` candle of the candle's trading date at the company's exchange. `null` when that daily candle is not stored, for example today's. |
| `sentimentBasic7d` | `SentimentScore \| null` | Score of the 7-day sentiment that applies to this candle. `null` when no run applies. |
| `sentimentNews1d` | `SentimentScore \| null` | Score of the daily news rating that applies to this candle. `null` when none exists yet. |
| `sector` | `Sector` | The canonical `Company.sector` of the company. |

Which run applies to a candle is defined in [Communication](../Librarium/Communication.md#company-market-sentiment-data-rows). `sentimentBasic7d` corresponds to the 7-day window.

`CompanyMarketSentimentDataRowFilters` is the query contract used by The Emperor and Librarium to read company market sentiment data rows. All fields are optional: `companyId` (`string`), `sector` (`Sector`), `from` (inclusive) and `to` (exclusive) UTC timestamps on `startAt`, `latest` (`boolean`, keeps only the newest candle per company), and `limit` (positive whole `number`). `from` must be earlier than `to` when both are given. The API requires `from` and `to` unless `latest` is true.

### News types

Defined in [NewsTypes.ts](../../../backend/Shared/types/news/NewsTypes.ts) and owned by Shared. Auspex produces `NewsItemRaw` values, validates them and adds their full text, The Emperor passes them on, and Librarium stores them. See [Auspex Global functions](../Auspex/GlobalFunctions.md#run-a-news-batch).

`NEWS_ITEM_FETCH_STATUSES` is the single list of outcomes when fetching the full text of an item: `direct` (plain HTTP request), `deepseek_fetch` (provider fetch fallback), `paywall`, `blocked`, `not_found` (HTTP 404, often an invented URL), and `error`. `NewsItemFetchStatus` is derived from it.

`NEWS_ITEM_PUBLISHED_PRECISIONS` is the list `minute`, `day`, and `NewsItemPublishedPrecision` is derived from it.

`NewsItemRaw` is one item read from the provider answer, with its publication time already converted to UTC. All fields are required.

| Field | Type | Meaning |
| --- | --- | --- |
| `title` | `string` | Headline. |
| `url` | `string` | URL as given, not yet normalised. |
| `publishedAt` | `string` | UTC publication timestamp, `YYYY-MM-DDTHH:mm:ss.sssZ`. |
| `publishedPrecision` | `NewsItemPublishedPrecision` | `minute` when the source gave a time and zone. `day` when it gave only a date, stored at 12:00 UTC. |
| `source` | `string` | Name of the outlet or author. |
| `sourceType` | `SourceType` | Kind of source, from the [source type list](ValueList.md#call-types-and-source-types). |
| `summaryEn` | `string` | Summary in English. |
| `language` | `string` | Original language, ISO 639-1 code such as `fr`. |
| `companyIds` | `string[]` | IDs of the companies the item mentions. |
| `sector` | `Sector` | The single sector the item is filed under. |

`NewsItemStored` is `NewsItemRaw` after validation and storage. It keeps every field above and adds the following.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | `number` | Assigned by storage. |
| `normalizedUrl` | `string` | URL without `utm_*` parameters and `#fragment`. Unique in storage: a second item with the same value is ignored. |
| `queriedCompanyId` | `string \| null` | Company the call was made for. `null` when the call targeted a sector. It differs from `companyIds`, which lists the companies the article mentions. |
| `fullText` | `string \| null` | Full article text. `null` when it could not be fetched. The summary and URL are always stored. |
| `fetchStatus` | `NewsItemFetchStatus` | How `fullText` was obtained, or why it is missing. |
| `fetchError` | `string \| null` | Error message when the fetch failed. |
| `collectedAt` | `string` | UTC collection timestamp, `YYYY-MM-DDTHH:mm:ss.sssZ`. |

`NewsItemClean` is a `NewsItemRaw` that passed validation, plus `normalizedUrl`. `NewsItemNew` is `NewsItemStored` without `id`: an item ready to store.

`CompanyNewsCollectionResult` is the outcome for one company, passed from Auspex to The Emperor. All fields are required.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Queried company. |
| `sector` | `Sector` | Sector whose prompt was used. |
| `ok` | `boolean` | Whether the collection succeeded. |
| `errorMessage` | `string \| null` | Reason of a failure. |
| `items` | `NewsItemNew[]` | Items ready to store. Empty on failure. |
| `details` | `CompanyNewsCollectionCallDetails` | Counters. `insertedCount` is 0 until The Emperor has saved the items. |
| `flaggedTexts` | `{ url: string; overlap: number }[]` | The doubtful texts, for The Emperor to print. Not stored. |
| `runAt` | `string` | UTC time of the provider call. |

`CompanyNewsCollectionCallDetails` holds the counters of one news call, stored in the `details` of its [call log](#call-log-types) entry: `dateFrom` and `dateTo` (`string`), and the whole numbers `receivedCount`, `rejectedTypeCount`, `rejectedDateCount`, `rejectedUrlCount`, `duplicateCount`, `insertedCount`, `fullTextMissingCount` (rejected texts included), `dateMismatchCount` (items whose page date differs from DeepSeek's by more than one day, including those then dropped), and `textFlaggedCount` (kept texts that share little with their summary).

### Daily news sentiment types

Defined in [CompanySentimentNewsResultTypes.ts](../../../backend/Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts) and owned by Shared. Built with the [table](../Librarium/TableBuilder.md#daily-news-sentiment-table), the [Auspex call](../Auspex/CallFunctions.md#daily-news-call) and [batch](../Auspex/GlobalFunctions.md#run-a-daily-news-batch), the Librarium [functions](../Librarium/Communication.md#daily-news-sentiment), and the Emperor [script](../TheEmperor/Scripts.md#daily-news-sentiment-script); not yet run with the real DeepSeek API.

`CompanySentimentNewsInput` is what Auspex receives for one company and day: `company` (`Company`), `day` (`string`, UTC `YYYY-MM-DD`), and `articles` (`NewsItemStored[]`).

`CompanySentimentNewsResult` is the stored rating. All fields are required.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Permanent Inquisitor company identifier. |
| `sector` | `Sector` | Sector of the company. |
| `day` | `string` | UTC day, `YYYY-MM-DD`. |
| `sentiment` | `Sentiment` | Rating of the day. |
| `rationale` | `string` | Nonblank explanation of the rating. |
| `latestCollectedAt` | `string` | UTC timestamp (`YYYY-MM-DDTHH:mm:ss.sssZ`) of the most recent `collectedAt` among the articles read, from [`latestTimestamp`](Helpers.md). Never later than `runAt`. Part of the key. |
| `latestPublishedAt` | `string` | UTC timestamp of the latest publication time among the articles read, from [`latestTimestamp`](Helpers.md). An article with only a date (`publishedPrecision` `day`) counts as published at the earlier of its `collectedAt` and the end of its day (`YYYY-MM-DDT23:59:59.999Z`). Never later than `runAt`. It places the rating on the candles; it is not part of the key (schema version 15). |
| `articleCount` | `number` | Positive whole number of articles sent to the model, at most the daily cap. |
| `provider` | `string` | Provider identifier. |
| `model` | `string` | Nonblank model name. |
| `runAt` | `string` | UTC timestamp of the run, `YYYY-MM-DDTHH:mm:ss.sssZ`. Informational: not part of the row's key, so the time of day of an analysis is read from it. |

A row is identified by `companyId`, `day`, `latestCollectedAt`, and `articleCount`: a day rated again after new articles arrive gets a new row.

### Call log types

Defined in [CallLogTypes.ts](../../../backend/Shared/types/workflows/CallLogTypes.ts) and owned by Shared. One entry records one external call of any type, so the same log serves sentiment, news, and later calls. `CallType` comes from [`CALL_TYPES`](ValueList.md#call-types-and-source-types). The existing `analysisType` of sentiment results and prompts is unchanged: `"sentiment"` is a member of `CallType`.

`NewCallLog` is an entry before storage. `CallLog` adds the `id` that storage assigns.

| Field | Type | Meaning |
| --- | --- | --- |
| `runAt` | `string` | UTC timestamp of the call, `YYYY-MM-DDTHH:mm:ss.sssZ`. |
| `callType` | `CallType` | Kind of call. |
| `companyId` | `string \| null` | Company the call targeted. |
| `sector` | `Sector \| null` | Sector the call targeted. At least one of `companyId` and `sector` is set. |
| `ok` | `boolean` | Whether the call succeeded. |
| `errorMessage` | `string \| null` | Error message when it failed. |
| `details` | `Record<string, number \| string>` | Counters and values specific to the call type, such as `CompanyNewsCollectionCallDetails`. |

The declarations and lists take no runtime input and return nothing. They are checked by the strict TypeScript check (`npm run typecheck`).

### Sector types

- [`Sector`](../../../backend/Shared/types/domain/SectorTypes.ts)

### Company

- The required fields are `companyId: string`, `name: string`, `ticker: string`, `exchange: string`, and `sector: Sector`. `sector` is the canonical company classification. [Value List](ValueList.md#semiconductors--hardware-technology-listings) defines additional sentiment eligibility.
- [`Company`](../../../backend/Shared/types/domain/CompanyTypes.ts) gains a required `yahooSymbol: string`, the [Yahoo Finance symbol](ValueList.md#yahoo-symbols).

## Open decisions

- None.
