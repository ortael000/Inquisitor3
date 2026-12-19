# Call functions (Adeptus Financiorum)

Status: Tested · Workbook ID: ADF-01 · Folder: `backend/AdeptusFinanciorum/CallFunctions/`
Module: [Adeptus Financiorum](AdeptusFinanciorum.md)

## Purpose and scope

Fetch the candles of one company and one interval from Yahoo Finance. File: `fetchMarketCandle.ts`.

## Inputs, outputs, and types

`fetchMarketCandle(request: CandleRequest, now: Date): Promise<Candle[]>`. Both types are [Shared candle types](../Shared/GlobalType.md#candle-types).

## Logic and behavior

1. `period1` is the later of `request.from` and `now` minus 727 days; without `from`, it is `now` minus 727 days.
2. `period2` is `now`.
3. Call the `yahoo-finance2` function `chart(request.company.yahooSymbol, { period1, period2, interval: request.interval, includePrePost: false })`. The module validates the answer itself, so the library's own strict result validation is turned off if the library offers it (module option `validateResult: false`).
4. Pass the answer to [`readYahooChart`](Helpers.md) with the company ID, interval, and `now`.

Any library or data error throws: unknown symbol, network failure, HTTP 429 (too many requests), or a structurally wrong answer. There is no retry helper: the library handles Yahoo's cookies, and the next run retries a failed company.

## Dependencies

- Calls: Helpers (ADF-05).
- Uses: GlobalType (SHR-01).
- External: Yahoo Finance through `yahoo-finance2` version 4.

## Verification

Offline tests with a fake network (`globalThis.fetch`), in [`batchMarketCandle.test.ts`](../../../backend/AdeptusFinanciorum/GlobalFunctions/tests/batchMarketCandle.test.ts): the dates and options sent for a request with no `from`, a recent `from`, and a `from` older than 727 days; a library error is thrown to the caller.

## Open decisions

- None.
