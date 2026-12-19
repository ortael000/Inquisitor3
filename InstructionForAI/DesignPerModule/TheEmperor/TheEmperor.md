# The Emperor

Status: Built · Language: TypeScript · Root folder: `backend/TheEmperor/`

## Purpose

Entry point of Inquisitor. Assembles the application by calling the public functions of the other modules. It is the only module allowed to call other modules. The types and lists shared across the project, including the company list, live in [Shared](../Shared/Shared.md).

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| MainApp | [MainApp.md](MainApp.md) | `MainApp/` | Starts the application and serves the data to Imperial Light through a local API. | EMP-01 |
| Scripts | [Scripts.md](Scripts.md) | `Scripts/` | Runs sentiment research, collects news, updates market candles, and refreshes the company market sentiment data rows in Librarium. | EMP-02 |
| Config | This document | `Config/` | Reads `DATA_DIR`, `HOST`, and `PORT` from the environment, with local defaults. Used by MainApp and Scripts. | EMP-03 |

## Main flows

1. **Research:** The Emperor chooses the companies of the sector, runs `callCompanySentimentBasic` for them with `batchCompanyAnalysis` from Auspex [Exported Functions](../Auspex/ExportedFunctions.md) and passes the results to Librarium.
2. **Market data:** [`run:market-candle`](Scripts.md#market-data-script) reads the last stored times from Librarium, calls Adeptus Financiorum, and passes the candles back to Librarium one company at a time. `--full` reloads one company's history.
3. **Global analysis:** [`run:market-sentiment-data`](Scripts.md#company-market-sentiment-data-rows-script) asks Librarium to join the stored candles and sentiment results.
4. **News:** [`run:news-collection`](Scripts.md#news-collection-script) runs Auspex `buildCompanyNewsCollection` for the chosen companies and saves the items and call log in Librarium.
5. **Display:** Imperial Light → MainApp → Librarium → data back to Imperial Light.

## Dependencies

- Calls: Auspex, Librarium, and Adeptus Financiorum.
- Uses: Shared for global types and for the company list used by MainApp and the market data workflow.
- Called by: Imperial Light, through the MainApp local API over HTTP.

## Open decisions

1. The MainApp endpoints and response types for shared lists. The sentiment results route is available through the [local API](MainApp.md).
2. Whether any scripts will run on a schedule.
