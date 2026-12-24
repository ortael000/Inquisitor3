# Adeptus Financiorum

Status: Tested · Language: TypeScript · Root folder: `backend/AdeptusFinanciorum/`

## Purpose

Fetches hourly (`1h`) and daily (`1d`) stock candles from Yahoo Finance for the companies The Emperor passes in, and returns them in memory. It never reads Librarium or the company list. Built on the same pattern as Auspex.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| Call functions | [CallFunctions.md](CallFunctions.md) | `CallFunctions/` | Fetch the candles of one company and interval from Yahoo Finance. | ADF-01 |
| Global functions | [GlobalFunctions.md](GlobalFunctions.md) | `GlobalFunctions/` | Run a batch of requests and collect candles and failures. | ADF-02 |
| Helpers | [Helpers.md](Helpers.md) | `Helpers/` | Check Yahoo's answer and turn it into candles. | ADF-05 |
| Exported Functions | [ExportedFunctions.md](ExportedFunctions.md) | `index.ts` | Public entry point for The Emperor. | ADF-06 |

The module has no types of its own and needs no API key. A `types/` folder is created only if a module-only type appears.

## Public contract

`batchMarketCandle(requests: readonly CandleRequest[], now?: Date): Promise<RunResult<Candle>>`, see [Global functions](GlobalFunctions.md). `Candle`, `CandleRequest`, and `RunResult` are [Shared types](../Shared/GlobalType.md#candle-types).

## Decisions

- **Source:** Yahoo Finance through the unofficial npm package `yahoo-finance2` (version 4), a runtime dependency in `package.json`. It needs no API key. Yahoo can break it without notice and there is no service guarantee. Personal and research use.
- **Data:** `1h` and `1d` candles, regular trading hours only, for every company in the Shared list. Both reach back at most 727 days (Yahoo allows about 730 days of hourly history). A recently listed company has a shorter history. For Boost Run and ChronoScale, Yahoo returns daily candles from long before their hourly ones, probably from a predecessor listing: check before using them.
- **Volume:** Yahoo's intraday volume is incomplete: hourly candles add up to about 27–70% of the daily volume in Europe and about 66% for Apple (the closing auction is missing, the first European candle often shows 0, and off-book trades are probably excluded). Daily volume looks complete for each stock's main exchange. Hourly volume is stored as received, except that a 0 never replaces a [volume already stored](../Librarium/Communication.md#market-candles), and must not be used to compare companies or markets; use daily volume. This is why daily candles are collected too.
- **Time:** a `1h` candle keeps its real UTC start. A `1d` candle stores a [date label](../Shared/GlobalType.md#candle-types): the trading date in the exchange's own time zone. Trading hours and time zones come from Yahoo's answer, never from fixed UTC hours, because the US and Europe change clocks on different dates and half trading days exist. A later cross-market analysis converts with each exchange's time zone.
- **Schedule:** a manual script, [`run:market-candle`](../TheEmperor/Scripts.md#market-data-script).
- **Failures:** a failed company is reported and never stops the run.

## Scale

About 200 companies would mean about 400 Yahoo calls per run, about 5–6 minutes with the pause between calls. Table growth is described in [The Database](../Librarium/Database.md#logic-and-behavior).

## Known limitations

- Prices are stored as received at fetch time. Whether Yahoo adjusts hourly prices for stock splits is not verified, and older stored prices are not adjusted again afterwards. The remedy is [`--full`](../TheEmperor/Scripts.md#market-data-script), which only reaches the last 727 days.
- A renamed or delisted Yahoo symbol makes that company fail visibly on every run, with exit code 1. Yahoo removes the history of delisted stocks; the copy already stored in Librarium is kept.
- One permanently invalid candle (a price of 0 or less, or `high` below `low`) makes its company fail on every run (accepted). If that happens, the fallback is to skip and report that candle.
- On half trading days the closing auction, traded at the close, falls outside regular hours and is not in the hourly candles.
- Hourly volume is incomplete (see **Volume** above). Use daily volume for volume analysis.

## Dependencies

- Uses: GlobalType and Value List from Shared (types only).
- External: Yahoo Finance through `yahoo-finance2` version 4.
- Called by: The Emperor Scripts (EMP-02).

## Open decisions

1. Whether collection will run on a schedule.
2. Which provider replaces Yahoo Finance if it stops working.
