# Exported Functions (Auspex)

Status: Tested | Workbook ID: AUS-06 | File: `backend/Auspex/index.ts`
Module: [Auspex](Auspex.md)

## Purpose and scope

The public catalog of predefined Auspex analyses that The Emperor can run.

## Inputs, outputs, and types

Each export follows the shared [AnalysisRunner](../Shared/GlobalType.md#analysis-result-types) contract. Both sentiment runners take zero arguments and return `Promise<SentimentResult[]>`.

| Export | Sector | Prompt |
| --- | --- | --- |
| `runNasdaqAiSentiment` | `nasdaq-ai` | `nasdaq-ai.sentiment` |
| `runNasdaqItSentiment` | `nasdaq-it` | `nasdaq-it.sentiment` |

## Logic and behavior

Each runner passes its sector and prompt identifier to `runSentimentBatch`. The batch applies the shared default windows of 3 and 14 days and controls concurrency. A runner returns the batch results or propagates its rejection.

## Dependencies

- Calls [Global functions](GlobalFunctions.md) (AUS-02) to run the batch.
- Uses [GlobalType](../Shared/GlobalType.md#analysis-result-types) (SHR-01) for the runner and result types.

## Verification

Strict TypeScript checking passed. Offline checks confirmed that importing the catalog starts no research, each export uses its sector's prompt and companies, and each returns 18 results across the 3- and 14-day windows with mocked DeepSeek responses. Both exports rejected on a mocked HTTP 401 and started no further groups.
