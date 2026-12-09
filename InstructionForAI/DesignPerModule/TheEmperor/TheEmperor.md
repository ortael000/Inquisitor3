# The Emperor

Status: In design · Language: TypeScript · Root folder: `backend/TheEmperor/`

## Purpose

Entry point of Inquisitor. Assembles the application by calling the public functions of the other modules. It is the only module allowed to call other modules. The types and lists shared across the project, including the company list, live in [Shared](../Shared/Shared.md).

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| MainApp | [MainApp.md](MainApp.md) | `MainApp/` | Starts the application and serves the data to Imperial Light through a local API. | EMP-01 |
| Scripts | [Scripts.md](Scripts.md) | `Scripts/` | Runs sentiment research and saves batches to Librarium. Market data collection is in design. | EMP-02 |

## Main flows

1. **Research:** The Emperor calls the Nasdaq AI or Nasdaq IT runner from Auspex [Exported Functions](../Auspex/ExportedFunctions.md) and passes the results to Librarium.
2. **Market data:** Script → Adeptus Financiorum → market data → Librarium.
3. **Display:** Imperial Light → MainApp → Librarium → data back to Imperial Light.

## Dependencies

- Calls: Auspex, Librarium, and Adeptus Financiorum.
- Uses: Shared for global types and for the company list used by MainApp and the market data workflow.
- Called by: Imperial Light, through the MainApp local API over HTTP.

## Open decisions

1. The MainApp API endpoints and response types. Agreed: MainApp runs a small local API that reads from Librarium and serves every list and result to Imperial Light; see [MainApp](MainApp.md).
2. Whether any scripts will run on a schedule.
