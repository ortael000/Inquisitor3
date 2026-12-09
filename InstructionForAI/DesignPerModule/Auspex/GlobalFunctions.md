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

Returns `Promise<SentimentResult[]>` using the [shared result type](../Shared/GlobalType.md#analysis-result-types). The array follows the requested window order and, within each window, the Shared company list order. A batch with no successful calls returns an empty array.

The [Exported Functions](ExportedFunctions.md) catalog calls this batch with the settings for each predefined sentiment analysis.

## Logic and behavior

1. Validate the sector, prompt identifier, and windows before starting any calls.
2. Select the sector's companies from the Shared company list. This batch reads the list directly so its caller supplies a sector.
3. For each window, start the next group of up to three companies together with `Promise.all`. Wait for the group to finish before starting the next one.
4. Append each result whose call reports success and log the cumulative count after each append. Log the sector, company ID, window, and reason for each failed call to standard error. Continue through all groups and windows. The core call owns response validation and provider retries.

## Dependencies

- Calls: [Call functions](CallFunctions.md) (AUS-01) for each company and window.
- Uses: [GlobalType](../Shared/GlobalType.md) (SHR-01) and [Value List](../Shared/ValueList.md) (SHR-02) for the shared types, companies, sectors, and default windows.

## Verification

Strict TypeScript checking passed. Offline checks for both sectors returned all 18 results when every call succeeded and the expected 17 results after either an early malformed response or a final HTTP 400. Each batch attempted all 18 calls. When every call returned HTTP 401, the batch returned an empty array. A mismatched prompt and duplicate windows still caused the batch to reject before making a call.
