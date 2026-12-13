# Global functions (Adeptus Financiorum)

Status: Tested · Workbook ID: ADF-02 · Folder: `backend/AdeptusFinanciorum/GlobalFunctions/`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

Run a batch of candle requests. File: `fetchCandleBatch.ts`.

## Inputs, outputs, and types

`fetchCandleBatch(requests: readonly CandleRequest[], now?: Date): Promise<RunResult<Candle>>`. The types are [Shared types](../Shared/GlobalType.md#candle-types). `now` defaults to the current time and exists for tests.

## Logic and behavior

Requests run one at a time, with a short pause of about 300–600 ms between Yahoo calls. A request that throws becomes a `RunFailure` `{ companyId, reason }`, and the others continue. `results` joins all successful candles, in no guaranteed order, and may be empty. An empty input returns empty `results` and `failures`.

## Dependencies

- Calls: Call functions (ADF-01).
- Uses: GlobalType (SHR-01).
- Called by: Scripts (EMP-02), through [Exported Functions](ExportedFunctions.md).

## Verification

Offline tests in [`fetchCandleBatch.test.ts`](../../../backend/AdeptusFinanciorum/GlobalFunctions/fetchCandleBatch.test.ts), passed on 2026-12-12: empty input, several companies, and one mocked failing company that is reported while the others are returned.

## Open decisions

- None.
