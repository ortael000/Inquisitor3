# Imperial Light (front end)

React single-page app that shows the collected data. It gets all its data from the MainApp API over HTTP and imports only types from `backend/Shared` (with `import type`, so no backend code is bundled). Design: [Imperial Light](../../InstructionForAI/DesignPerModule/ImperialLight/ImperialLight.md).

## Stack

React 19, Vite, strict TypeScript, react-router-dom, Mantine (UI and date picker), TanStack Query (loading and cache), Lightweight Charts v5 (candles and panes). ECharts is not installed yet. Add it with the first chart that needs it.

## Folders

| Folder | Component | Holds |
| --- | --- | --- |
| `FrontStructure/` | IML-01 | `app/` (start, providers, router), `layouts/` (the four layouts and the layout choice), `pages/` and `pages/pageRegistry.ts`. |
| `CallData/` | IML-02 | `requests/` (plain fetch functions), `queries/` (TanStack Query hooks), `helpers/`. |
| `DataVisualiser/` | IML-03 | `marketChart/` (the chart component), `helpers/` (pure data shaping), `types/`. |
| `config/` | | `api.ts`, the only file that reads `VITE_API_URL`. |
| `types/` | | Types used by more than one component of this module. |

## Add a page

1. Create `FrontStructure/pages/<name>/main<Name>Page.tsx` and its CSS file. Use subfolders `buttons/`, `popups/`, `smallComponent/`, `helpers/` when needed.
2. Add one entry to `pages/pageRegistry.ts` with `path`, `label` and `component`. The router and the menu are built from that list.
3. The user switches between four layouts (Desk, Studio, Report, Imperium) with the drop-down in the header, and the choice is saved in the browser. A new layout is a name in `LayoutNameType`, an entry in `FrontStructure/layouts/layoutNames.ts`, a component and CSS in `mainLayout.tsx` and `mainLayout.css`, and one line in `LAYOUT_COMPONENTS`. Page CSS can adapt to a layout with `[data-layout="<name>"]`.

## Configuration

`config/api.ts` sets the API address. `VITE_API_URL` overrides it, for example to view real data from the server. Without it, `npm run dev` calls `http://localhost:3000` (the API allows browsers on `localhost` and `127.0.0.1` only) and a production build uses the same origin (`/api` behind Caddy).

## Commands

Run from this folder, with Node.js 24 (see the root `.nvmrc`).

- `npm install` installs the dependencies.
- `npm run dev` starts the dev server. Start the API first with `npm run api` from the repository root.
- `npm run typecheck` checks all TypeScript in strict mode.
- `npm test` runs the `*.test.ts` files with Node's test runner. The root `npm test` runs them too.
- `npm run build` checks types, then writes the static files to `dist/`, which Caddy serves.

## Behavior to know

- The API cuts a result at `limit` rows without telling the caller. `fetchCompanyMarketSentimentDataRows` splits any slice that returns exactly 50,000 rows into two halves and joins them.
- A company appears only under its own `sector` from `/api/companies`. NVIDIA, AMD, Broadcom and Micron are listed under their Nasdaq sector, not under `semiconductors-hardware`.
- A missing sentiment or daily volume (`null`) is drawn as a gap, never as 0.
