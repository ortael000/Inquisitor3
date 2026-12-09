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

Each runner passes its sector and prompt identifier to `runSentimentBatch`. The batch applies the shared default windows of 3 and 14 days and controls concurrency. A runner returns the successful results, which may be an empty array.

## Dependencies

- Calls [Global functions](GlobalFunctions.md) (AUS-02) to run the batch.
- Uses [GlobalType](../Shared/GlobalType.md#analysis-result-types) (SHR-01) for the runner and result types.

## Verification

Strict TypeScript checking passed. With mocked DeepSeek responses, both runners returned 18 results when all calls succeeded, 17 after a single malformed response or final HTTP 400, and an empty array when all calls returned HTTP 401.
