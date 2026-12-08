# Global functions (Auspex)

Status: Tested | Scope: DeepSeek sentiment batching | Workbook ID: AUS-02 | Folder: `backend/Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

[runSentimentBatch](../../../backend/Auspex/GlobalFunctions/runSentimentBatch.ts) runs DeepSeek sentiment analysis once for each company in a sector and each requested search window.

## Inputs, outputs, and types

| Argument | Type | Contract |
| --- | --- | --- |
| `sector` | [`Sector`](../Shared/GlobalType.md#sector-types) | Selects the companies to research. |
| `promptId` | `string` | Must match `<sector>.sentiment`. |
| `windowsDays` | `readonly number[]`, optional | Must contain distinct positive safe integers. Defaults to [3 and 14 days](../Shared/ValueList.md) when omitted. |

Returns `Promise<SentimentResult[]>` using the [shared result type](../Shared/GlobalType.md#analysis-result-types). The array follows the requested window order and, within each window, the Shared company list order. A valid sector with no listed companies returns an empty array.

The [Exported Functions](ExportedFunctions.md) catalog calls this batch with the settings for each predefined sentiment analysis.

## Logic and behavior

1. Validate the sector, prompt identifier, and windows before starting any calls.
2. Select the sector's companies from the Shared company list. This batch reads the list directly so its caller supplies a sector.
3. For each window, start the next group of up to three companies together with `Promise.all`. Wait for the group to finish before starting the next one.
4. Append successful results. If a call reports a failure, reject with its company ID, window, and reason once the group finishes. No subsequent group starts and the caller receives no partial array. The core call owns provider retries.

## Dependencies

- Calls: [Call functions](CallFunctions.md) (AUS-01) for each company and window.
- Uses: [GlobalType](../Shared/GlobalType.md) (SHR-01) and [Value List](../Shared/ValueList.md) (SHR-02) for the shared types, companies, sectors, and default windows.

## Verification

Strict TypeScript checking passed. Offline integration checks exercised the real batch and core call with mocked DeepSeek responses. They covered both sectors, 18 results per default batch, a maximum of three calls in flight, custom windows, invalid input, a missing API key, and rejection after HTTP 400, 401, or 402 without starting a second group.
