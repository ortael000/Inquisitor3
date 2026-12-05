# GlobalType (Shared)

Status: In design · Workbook ID: SHR-01 · Proposed folder: `Shared/types/`
Module: [Shared](Shared.md)

## Purpose and scope

Types shared across modules, such as the company and the stored research and market results. Librarium's tables follow these types. Each type is defined once here and imported by the modules that use it.

## Inputs, outputs, and types

Not applicable: this component defines types only. Document each type here with its name, purpose, and fields, including required and optional fields.

### Analysis result types

Proposed file: `Shared/types/AnalysisResultTypes.ts`. It holds the result types of Auspex analyses. Both types below go in this one file.

| Type | Purpose | Fields |
|---|---|---|
| `Sentiment` | The five-level sentiment scale. | One of `'very_pessimistic'`, `'pessimistic'`, `'neutral'`, `'optimistic'`, `'very_optimistic'`. |
| `SentimentResult` | One sentiment analysis of one company for one time window, produced by Auspex and stored by Librarium. | See below. All fields are required. |

`SentimentResult` fields:

| Field | Type | Meaning |
|---|---|---|
| `companyId` | `string` | Identifier of the company from the company list. Its format follows the company type, still open. |
| `analysisType` | `string` | The analysis type of the prompt that produced the result, for example `sentiment`. |
| `sector` | `Sector` | The sector of the prompt that produced the result, for example `it-ai`. It is stored rather than looked up from the company list, so a result keeps its sector if the company is later reclassified. Together with `analysisType`, it identifies the prompt. |
| `provider` | `string` | The AI provider that produced the result, for example `deepseek`. |
| `analysisDate` | `string` | Date of the run, ISO format `YYYY-MM-DD`. |
| `windowDays` | `number` | Search window in days, for example 3 or 14. |
| `sourceCount` | `number` | Number of sources quoted, a whole number of 0 or more. No list of URLs is kept. |
| `sentiment` | `Sentiment` | The sentiment noted. |

### Run result types

Proposed file: `Shared/types/RunResultTypes.ts`. It holds what a module's global function returns after processing a list of companies. Auspex returns `RunResult<SentimentResult>`, and Adeptus Financiorum will return a `RunResult` of its market data record type.

| Type | Purpose | Fields |
|---|---|---|
| `RunFailure` | A company skipped during a run, for example because of an API error or an invalid answer. | `companyId: string` (required), `reason: string` (required). |
| `RunResult<T>` | The outcome of a run over a list of companies: the valid results and the companies that failed. | `results: T[]` (required, may be empty), `failures: RunFailure[]` (required, may be empty). |

### Sector types

File: `Shared/types/SectorTypes.ts`. It holds the `Sector` type used by the prompts and the company list.

| Type | Purpose | Shape |
|---|---|---|
| `Sector` | One allowed sector identifier. The owner defines sectors at a granular level, and a sector may include where its companies are listed, for example large IT companies on Nasdaq. Identifiers are lowercase with hyphens because they also form prompt filenames. | Derived from the sector list: `(typeof SECTORS)[number]`, where `SECTORS` is imported from `Shared/Companies/Sectors.ts` ([Companies](Companies.md)). |

The sector values are defined only in the sector list next to the company list. Adding a sector there updates the type. Imperial Light imports only the `Sector` type and builds its sector filter from the companies returned by MainApp, because every company has a sector. Sectors carry no display name or description. If they need one later, sectors become a data list served by MainApp.

## Logic and behavior

Not applicable.

## Dependencies

- Used by: Auspex, Librarium, Imperial Light, and Adeptus Financiorum.
- Librarium TableBuilder (LIB-02) builds tables that follow these types.
- Uses: the sector list in Companies (SHR-02), from which the `Sector` type is derived. This import stays inside Shared.

## Verification

Open.

## Open decisions

- The company type and its identifier, and the market data record type.
- The first `Sector` identifiers.
