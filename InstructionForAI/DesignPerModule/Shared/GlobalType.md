# GlobalType (Shared)

Status: Built · Scope: company, sector, sentiment, and run result types · Design validated by the owner (recorded 2026-12-06) · Workbook ID: SHR-01 · Folder: `backend/Shared/types/`
Module: [Shared](Shared.md)

The TypeScript declarations in `backend/Shared/types/` are the source of truth for type definitions.

## Type inventory

### Analysis result types

Defined in [AnalysisResultTypes.ts](../../../backend/Shared/types/AnalysisResultTypes.ts) and owned by Shared. Auspex produces the result, The Emperor passes it to Librarium, and Librarium stores and retrieves it.

`SENTIMENTS` is the single list of approved ratings: `"very-optimistic"`, `"optimistic"`, `"neutral"`, `"pessimistic"`, and `"very-pessimistic"`. `Sentiment`, the rating for a company assessment, is derived from it. Code that checks a rating at runtime imports `SENTIMENTS` and keeps no copy: the Auspex call function, Librarium's read check, and Librarium's table rule. A database file created before a change to the list keeps its old table rule.

`SentimentResult` represents a successful assessment for one company and search window. All fields are required.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Permanent Inquisitor company identifier. |
| `sector` | `Sector` | Sector targeted by the analysis. |
| `analysisType` | `"sentiment"` | Identifies the kind of analysis. |
| `promptId` | `string` | Nonblank identifier of the prompt used, in `<sector>.<analysisType>` form, for example `"nasdaq-ai.sentiment"`. |
| `provider` | `string` | Provider identifier. The initial provider is `"deepseek"`. |
| `model` | `string` | Nonblank name of the provider model that produced the assessment, for example `"deepseek-flash"`. |
| `runAt` | `string` | UTC timestamp for the analysis run in `YYYY-MM-DDTHH:mm:ss.sssZ` format. |
| `windowDays` | `number` | Positive whole number of days in the search window. |
| `sentiment` | `Sentiment` | Rating assigned by the analysis. |
| `sourceCount` | `number` | Nonnegative whole number of sources counted in the analysis. |
| `rationale` | `string` | Nonblank explanation of the rating. |

The approved `rationale` is nonblank text explaining the rating in two or three sentences. It summarizes the material evidence from the search window and connects it to the company's outlook. If a completed search finds no qualifying evidence, the rationale explains why the rating is neutral and the source count is zero.

`AnalysisResult` collects the supported analysis output types. `SentimentResult` is its only member today. Add each new supported result type as a union member when its contract is defined.

`AnalysisRunner<TResult extends AnalysisResult>` is the shared function type for predefined Auspex analyses called by The Emperor. A runner takes no arguments and returns `Promise<TResult[]>`. The caller selects the supported result type through `TResult`. For example, `AnalysisRunner<SentimentResult>` returns `Promise<SentimentResult[]>`.

The declarations and the `SENTIMENTS` list take no runtime input and have no return value. Verify them with strict TypeScript checking. Code that constructs a result from external data enforces the timestamp, whole-number, and nonblank-text rules at its input boundary.

`SentimentResultFilters` is the query contract used by The Emperor and Librarium. The UTC timestamps `from` and `to` (`string`, same format as `runAt`) are required, so no query returns the whole table. `from` is inclusive, `to` is exclusive, and `from` must be earlier than `to`. The other fields are optional: `companyId` (`string`), `sector` (`Sector`), `promptId` (`string`), and `windowDays` (`number`). A range wider than the stored data is valid and returns the results that exist.

### Run result types

Defined in [`RunResultTypes.ts`](../../../backend/Shared/types/RunResultTypes.ts).

- `RunFailure` has two required strings, `companyId` and `reason`. Auspex uses it for the failure outcome of a single provider call.
- `RunResult<T>` defines two required arrays, `results: T[]` and `failures: RunFailure[]`. It currently has no callers. The [Auspex sentiment batch](../Auspex/GlobalFunctions.md#inputs-outputs-and-types) returns `Promise<SentimentResult[]>` and rejects if a company call fails.

### Sector types

- [`Sector`](../../../backend/Shared/types/SectorTypes.ts)

### Company

- [`Company`](../../../backend/Shared/types/CompanyTypes.ts)

## Open decisions

- The market data record type is still open.
