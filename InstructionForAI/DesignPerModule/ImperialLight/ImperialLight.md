# Imperial Light

Status: In design · Language: TypeScript · Proposed root folder: `frontend/ImperialLight/`

## Purpose

Web front end to explore and visualize the collected data.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| FrontStructure | [FrontStructure.md](FrontStructure.md) | `FrontStructure/` | Page layout, navigation, and styling (CSS). | IML-01 |
| CallData | [CallData.md](CallData.md) | `CallData/` | Functions that request data with filters, such as company, sector, period, or prompt. | IML-02 |
| DataVisualiser | [DataVisualiser.md](DataVisualiser.md) | `DataVisualiser/` | Graphs and tables used to review the data. | IML-03 |

## Dependencies

- Gets all its data, including every list, through the MainApp local API in Inquisitor Main.
- Uses: GlobalType from `backend/Shared`, through type-only imports, so no Shared code is bundled into the front end. Imperial Light keeps no copy of shared types or data. It gets the company list from Inquisitor Main, like the rest of its data.

## Open decisions

1. The data requests, which follow the MainApp endpoints once they are validated.
2. Framework: plain TypeScript, or React or similar.
3. Charting library.
4. The first screens and views to build.
