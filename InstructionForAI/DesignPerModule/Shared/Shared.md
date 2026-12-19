# Shared

Status: In design · Language: TypeScript · Root folder: `backend/Shared/`

## Purpose

Holds what every module shares: the global types, the sentiment ratings (`SENTIMENTS`), the company list, the sector list, the company market sentiment data row type, the exchange time zones, the call type and source type lists, the news and call log types, and the pure helpers in `Helpers/`. Shared is a library, not a workflow module. It has no functions for other modules to call, and every module, including Imperial Light, may import it.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its rules, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| GlobalType | [GlobalType.md](GlobalType.md) | `types/` | Types shared by several modules, such as the company, the sector, the stored research results, the price candles, and the company market sentiment data row. Librarium's tables follow these types. | SHR-01 |
| Helpers | [Helpers.md](Helpers.md) | `Helpers/` | Pure helpers used by several modules: the value checks `isRecord`, `isUtcTimestamp`, and `isPositiveWholeNumber`, and the date helper `tradingDate`. | SHR-03 |
| Value List | [ValueList.md](ValueList.md) | `ValueList/` | The canonical company list, sentiment sector eligibility, the sector list, default sentiment search windows, the call types and source types, and the time zone of each exchange. | SHR-02 |

## Rules

- Shared imports nothing from any other module.
- Shared holds only types, constant data, and small pure helper functions. It has no code with side effects, no file, network, or database access, and no Node-only dependency, so Imperial Light can import it in the browser.
- Each shared type and list is defined once here. Modules import it and never keep a copy.
- Auspex reads the company list to check and describe the companies it is given. The Emperor uses it to choose the companies to analyse, to supply companies to Adeptus Financiorum and to serve the list to Imperial Light.

## Dependencies

- Uses: nothing.
- Used by: The Emperor, Auspex, Librarium, Adeptus Financiorum, and Imperial Light (type-only imports).
