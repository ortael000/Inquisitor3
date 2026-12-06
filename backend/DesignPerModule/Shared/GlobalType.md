# GlobalType (Shared)

Status: In design · Workbook ID: SHR-01 · Folder: `Shared/types/`
Module: [Shared](Shared.md)

The TypeScript declarations in `Shared/types/` are the source of truth for type definitions.

## Type inventory

### Analysis result types

Defined in [AnalysisResultTypes.ts](../../../Shared/types/AnalysisResultTypes.ts) and owned by Shared. Auspex produces the result, Inquisitor Main passes it to Librarium, and Librarium stores and retrieves it.

`Sentiment` is the rating for a company assessment. Its values are `"very-optimistic"`, `"optimistic"`, `"neutral"`, `"pessimistic"`, and `"very-pessimistic"`.

`SentimentResult` represents a successful assessment for one company and search window. All fields are required.

| Field | Type | Meaning |
| --- | --- | --- |
| `companyId` | `string` | Permanent Inquisitor company identifier. |
| `sector` | `Sector` | Sector targeted by the analysis. |
| `analysisType` | `"sentiment"` | Identifies the kind of analysis. |
| `provider` | `string` | Provider identifier. The initial provider is `"deepseek"`. |
| `runAt` | `string` | UTC timestamp for the analysis run in `YYYY-MM-DDTHH:mm:ss.sssZ` format. |
| `windowDays` | `number` | Positive whole number of days in the search window. |
| `sentiment` | `Sentiment` | Rating assigned by the analysis. |
| `sourceCount` | `number` | Nonnegative whole number of sources counted in the analysis. |
| `rationale` | `string` | Nonblank explanation of the rating. |

The approved `rationale` is nonblank text explaining the rating in two or three sentences. It summarizes the material evidence from the search window and connects it to the company's outlook. If a completed search finds no qualifying evidence, the rationale explains why the rating is neutral and the source count is zero.

The TypeScript declarations have no runtime input or return value. Verify them with strict TypeScript checking. Code that constructs a result from external data enforces the timestamp, whole-number, and nonblank-text rules at its input boundary.

`SentimentResultFilters` is the optional query contract used by Inquisitor Main and Librarium. Its fields are all optional: `companyId` (`string`), `sector` (`Sector`), `windowDays` (`number`), and the UTC timestamps `from` and `to` (`string`, same format as `runAt`). The lower timestamp bound is inclusive and the upper bound is exclusive.

### Run result types

Defined in [`RunResultTypes.ts`](../../../Shared/types/RunResultTypes.ts).

- `RunFailure` has two required strings, `companyId` and `reason`. It identifies a company whose analysis failed and explains why.
- `RunResult<T>` has two required arrays, `results: T[]` and `failures: RunFailure[]`. Auspex uses it to return successful assessments and company-specific failures in one batch.

### Sector types

- [`Sector`](../../../Shared/types/SectorTypes.ts)

### Company

- [`Company`](../../../Shared/types/CompanyTypes.ts)

## Open decisions

- The market data record type is still open.
