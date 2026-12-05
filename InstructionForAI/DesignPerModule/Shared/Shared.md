# Shared

Status: In design · Language: TypeScript · Proposed root folder: `Shared/`

## Purpose

Holds what every module shares: the global types, the company list, and the sector list. Shared is a library, not a workflow module. It has no functions for other modules to call, and every module, including Imperial Light, may import it.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its rules, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| GlobalType | [GlobalType.md](GlobalType.md) | `types/` | Types shared by several modules, such as the company, the sector, and the stored research results. Librarium's tables follow these types. | SHR-01 |
| Companies | [Companies.md](Companies.md) | `Companies/` | The list of companies to research and track, and the sector list (`Sectors.ts`) from which the `Sector` type is derived. | SHR-02 |

## Rules

- Shared imports nothing from any other module.
- Shared holds only types and constant data. It has no code with side effects, no file, network, or database access, and no Node-only dependency, so Imperial Light can import it in the browser.
- Each shared type and list is defined once here. Modules import it and never keep a copy.
- At runtime, only Inquisitor Main reads the company list: Scripts pass the companies to Auspex and Adeptus Financiorum as input, and MainApp serves the list to Imperial Light.

## Dependencies

- Uses: nothing.
- Used by: Inquisitor Main, Auspex, Librarium, Adeptus Financiorum, and Imperial Light (type-only imports).

## Open decisions

1. If the company list becomes a Librarium table (open decision in [Companies](Companies.md)), it leaves Shared and only its type stays here.
