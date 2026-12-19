# Imperial Light

Status: Built · Scope: Explorer page · Language: TypeScript (React) · Folder: `frontend/ImperialLight/`

## Purpose

Web front end to explore and visualize the collected data. The first page, Explorer, lets the user pick a start date, an end date, a sector, and a company of that sector, then draws that company's company market sentiment data rows.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| FrontStructure | [FrontStructure.md](FrontStructure.md) | `FrontStructure/` | App start, router, the four switchable layouts, page registry, and the pages with their CSS. | IML-01 |
| CallData | [CallData.md](CallData.md) | `CallData/` | Functions and TanStack Query hooks that request data from MainApp with filters. | IML-02 |
| DataVisualiser | [DataVisualiser.md](DataVisualiser.md) | `DataVisualiser/` | Charts, and the pure helpers that shape rows for them. | IML-03 |

The [API calls guide](ApiCalls.md) describes every MainApp route a caller can use, its parameters, limits, and errors. The folder's [README](../../../frontend/ImperialLight/README.md) explains how to run, test, and extend it.

## Decisions that span components

- **Stack:** React 19 with function components only, Vite, strict TypeScript, react-router-dom, Mantine for UI components and the date picker, TanStack Query for loading and caching, Lightweight Charts v5 for the candles and the panes. ECharts is not installed. Add it with the first chart that needs it.
- **Types:** types used by more than one component live in the root `types/` folder (type names end in `Type`). A component's own types live in its `types/` folder. API types come from `backend/Shared/types` with `import type`, so no backend code is bundled. `tsconfig.json` reaches them through the relative import path. No `any`.
- **API address:** only `config/api.ts` reads `VITE_API_URL`. Without it, a dev build calls `http://localhost:3000` and a production build uses the same origin (`/api` behind Caddy, see [Deployment](../Deployment.md)).
- **Adding a page, layout, or chart:** a page is a folder under `FrontStructure/pages/` plus one line in `pageRegistry.ts`. A layout is a name in `LayoutNameType`, an entry in `layouts/layoutNames.ts`, and a component in `layouts/mainLayout.tsx`. A chart is a component in `DataVisualiser/` that takes already shaped series as props.
- **Layouts:** the user switches between Desk, Studio, Report, and Imperium with a drop-down in the header, and the choice is saved in the browser and applies to every page. A layout sets the page frame, the colors, the fonts, and the chart theme, and Mantine follows its color scheme. Page content is the same in every layout, and the page CSS arranges it with the `data-layout` attribute.
- **Naming:** camelCase file names, PascalCase components, pages named `main…Page`, one CSS file per page, page subfolders `buttons/`, `popups/`, `smallComponent/`, and `helpers/` for pure logic.
- **Lab:** a dev-only Lab section is planned. Only the `devOnly` flag on a page entry exists. Nothing else is designed.

## Dependencies

- Gets all its data, including every list, through the MainApp local API in The Emperor.
- Uses: GlobalType from `backend/Shared`, through type-only imports. Imperial Light keeps no copy of shared types or data.

## Open decisions

1. The Lab section: its pages, its layout, and what it shows.
2. The next pages and chart types, for example correlation views (ECharts).
3. Whether the API should tell the caller that a result was cut. Until then CallData splits any slice that returns exactly the limit.
4. Checking the Explorer page against the real MainApp and database.
