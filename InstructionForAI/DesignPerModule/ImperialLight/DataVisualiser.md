# DataVisualiser (Imperial Light)

Status: Built · Scope: market chart · Workbook ID: IML-03 · Folder: `frontend/ImperialLight/DataVisualiser/`
Module: [Imperial Light](ImperialLight.md)

## Purpose and scope

Charts used to review the data, and the pure helpers that shape rows for them. A chart component takes ready series as props and does no fetching.

## Inputs, outputs, and types

- `toChartSeries(rows: GlobalAnalysisRow[]): ChartSeriesType`.
- `ChartSeriesType` (`types/chartSeriesTypes.ts`) has `candles` (`CandlePointType`: `time`, `open`, `high`, `low`, `close`) and `dailyVolume`, `sentiment1d`, `sentiment3d`, `sentiment14d` (`ValuePointType`: `time` and an optional `value`). `time` is UTC seconds. A point without `value` is a gap. The sentiment series hold scores (-2 to 2). `MarketChart` turns them into colours.
- `ChartThemeType` (`types/chartThemeTypes.ts`): `background`, `text`, `grid`, `border`, `candleUp`, `candleDown`, `volume`, `bandNeutral` (the grey of a score-0 cell), and `fontFamily`.
- `MarketChart({ series, theme }: Props)` takes a `ChartSeriesType` and a `ChartThemeType` and returns the chart element. The page passes the theme of the chosen layout. A change of theme restyles the chart without recreating it.

## Logic and behavior

- `toChartSeries` sorts rows by `startAt` ascending, because the API sends newest first and the chart needs oldest first. It drops a repeated time, and it turns a `null` into a gap, never into 0. A score of 0 stays a value.
- `MarketChart` is one Lightweight Charts v5 chart with five panes that share one time axis and one crosshair, top to bottom: 1h candles (stretch 6), daily volume as a histogram (stretch 2), and three sentiment colour bands for the 1-day, 3-day, and 14-day windows (stretch 1 each). Each band is a row with one full-height cell per candle, coloured by that candle's score: -2 bright red, -1 red-orange, 0 grey, +1 light green, +2 bright green. A candle with no score (`null`) has no cell, so the band is empty there. The score colours are fixed in `MarketChart`, except the grey, which follows the theme. A legend of small pills under the chart explains them, and each band has a rounded label on top. The vertical grid lines are hidden and the crosshair is dashed. The band price scales are made invisible (transparent text), because hiding them with `visible: false` makes Lightweight Charts throw. The chart is created once, data is replaced when the series change, and the chart is removed when the component unmounts.
- Daily volume is the `dailyVolume` of each row, so it appears as one block per trading day. It is empty when the daily candle is not stored.
- A new chart type is a new folder here. ECharts is added with the first chart that needs it.

## Dependencies

- Uses: data from CallData (IML-02), through the page.
- Uses: GlobalType (SHR-01), through type-only imports, and the `lightweight-charts` library.
- Hosted by: FrontStructure (IML-01).

## Verification

Verified on 2026-12-13 with strict type checking and 3 automated tests of `toChartSeries` (ascending UTC seconds, null as a gap and 0 as a value, repeated time and no rows). A headless Chrome run against a mock API (fake data) drew the five panes with the colour bands in the three restyled layout themes (Desk ink blue, Studio white, Report paper). Not yet checked against the real data.

## Open decisions

- The next charts and tables, for example correlation views.
