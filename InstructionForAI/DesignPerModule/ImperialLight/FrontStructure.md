# FrontStructure (Imperial Light)

Status: Built · Scope: Explorer page · Workbook ID: IML-01 · Folder: `frontend/ImperialLight/FrontStructure/`
Module: [Imperial Light](ImperialLight.md)

## Purpose and scope

App start, providers, router, layouts, the page registry, and the pages with their CSS.

## Inputs, outputs, and types

- `PageEntryType` (root `types/pageTypes.ts`): `path`, `label`, `component`, and optional `devOnly`. A page no longer names a layout: the layout is the user's choice and applies to every page.
- `LayoutNameType` (`"desk" | "studio" | "report"`) and `LayoutDefinitionType` (root `types/layoutTypes.ts`): the name, label, color scheme (`light` or `dark`), Mantine control size, and chart theme (`ChartThemeType`, see [DataVisualiser](DataVisualiser.md)) of one layout.
- `ExplorerFiltersType` and `DayRangeType` (root `types/explorerTypes.ts`): the user's picks. The days are `YYYY-MM-DD` strings, and `sector` and `companyId` are `null` until picked.

## Logic and behavior

- `app/main.tsx` mounts `App`. `app/app.tsx` adds the layout choice, the Mantine provider (forced to the dark scheme for Desk), the TanStack Query client (data is fresh for 5 minutes, one retry, no refetch on window focus), the Explorer picks provider, and the router.
- `app/router.tsx` builds one route group from `pages/pageRegistry.ts`, with `MainLayout` around every page. A page with `devOnly: true` is only in a dev build (`getVisiblePages`).
- `layouts/layoutNames.ts` lists the four layouts with their settings, and `parseLayoutName` turns a saved value into a valid name, falling back to Studio. `layouts/layoutChoice.tsx` keeps the choice in React state and in the browser (`localStorage`, key `inquisitor.layout`), and holds `LayoutSwitcher`, the drop-down at the top of every layout.
- `layouts/mainLayout.tsx` sets `data-layout` on a wrapper and renders the chosen layout, each with its own header and page frame, and a small candle-bars logo (`BrandMark`, drawn in SVG). **Desk** is a night-time trading desk: ink-blue ground, one amber accent, a thin top bar with an underlined active link, and a page that fills the screen. **Studio** is a bright product: cool grey ground, white cards that float on a soft shadow, one indigo accent, and pill-shaped menu links. **Report** is an editorial page: warm paper, ink text, one oxblood accent, a serif masthead with a double rule, and a narrow column. **Imperium** is dark and gilded, in the mood of Warhammer 40,000 (mood only, no Games Workshop logo or artwork): green-black ground, aged gold accent, a centred small-caps masthead with an own-drawn octagon mark, double-ruled gold-brown frames, and serif type. The colors, radius, shadow and fonts of each layout are CSS variables in `mainLayout.css`; the fonts are system fonts, so nothing is downloaded. Every layout fades its page in once (about 0.5 s); switching layout remounts the page, so the switch animates too. Motion is switched off when the system asks for reduced motion. A new layout is a name in `LayoutNameType`, one entry in `layoutNames.ts`, one component and its CSS in `mainLayout.tsx` and `mainLayout.css`, and one line in the `LAYOUT_COMPONENTS` map.
- `pages/explorer/mainExplorerPage.tsx` exports `ExplorerFiltersProvider`, mounted in `app.tsx` above the router, so the picks (days, sector, company) live above the layouts: switching layout rebuilds the page but keeps the picks, which also survive moving to another page and back. They are not saved in the browser, so a reload resets them. Defaults: start day 1 December 2026 (fixed, so it will drift as time passes), end day today. Choosing a sector clears the company. It asks CallData for the sectors, the companies, and the rows, shapes the rows with `toChartSeries`, and draws `MarketChart`. It shows a title block for the company (name and small pills for ticker, exchange, sector and period). Its messages share one `StateBlock` (line icon, title, one sentence): "Pick a company" before a choice, "No data for these dates", and an error with a "Try again" button that refetches. While rows load, a shimmer placeholder the size of the chart shows instead of a spinner. The page markup is the same in every layout. `explorerPage.css` arranges it per layout with the `data-layout` attribute: Desk puts the filters in one panel row and the chart in a bordered panel that fills the screen, Studio puts the filters in a left card and the chart in a large floating card, and Report shows a large serif title, a row of filters, and the chart as a figure with a caption.
- `smallComponent/explorerFilterBar.tsx` has two date inputs (start date and end date), the sector select, and the company select. Each date input limits the other: the start cannot pass the end, and the end cannot precede the start. A single range picker was dropped because it only reports a pick once both days are chosen, so a controlled one never accepted the first click. Companies are the ones from `/api/companies` whose `sector` equals the picked sector. A company appears under its own sector only, so NVIDIA, AMD, Broadcom, and Micron are listed under their Nasdaq sector, not under `semiconductors-hardware`.
- A new page is a folder under `pages/` and one entry in `pageRegistry.ts`.

## Dependencies

- Uses: CallData (IML-02) hooks and DataVisualiser (IML-03) charts and helpers.
- Hosts: DataVisualiser (IML-03).

## Verification

Verified on 2026-12-13 after the visual redesign: strict type check passed, `vite build` passed, and 3 automated tests cover the layout names (4 layouts). A headless Chrome run against a mock API (fake data, not the real backend) drew the empty, loaded and error states in all three layouts, with no browser errors. Not yet checked against the real MainApp.

## Open decisions

- The Lab pages, and whether the Lab needs its own layout.
