# Inquisitor Main

Status: In design · Language: TypeScript · Proposed root folder: `InquisitorMain/`

## Purpose

Entry point of Inquisitor. Assembles the application by calling the public functions of the other modules. It is the only module allowed to call other modules. The types and lists shared across the project, including the company list, live in [Shared](../Shared/Shared.md).

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| MainApp | [MainApp.md](MainApp.md) | `MainApp/` | Starts the application and exposes the data to Imperial Light (see open decision 1). | MAIN-01 |
| Scripts | [Scripts.md](Scripts.md) | `Scripts/` | Runnable workflows, for example: run an Auspex research on a company list and store the results in Librarium; collect market data with Adeptus Financiorum and store it. | MAIN-02 |

## Main flows

1. **Research:** Script → Auspex global function (prompt, time window, and companies), once with 3 days and once with 14 days → results → Librarium.
2. **Market data:** Script → Adeptus Financiorum → market data → Librarium.
3. **Display:** Imperial Light → MainApp → Librarium → data back to Imperial Light.

## Dependencies

- Calls: Auspex, Librarium, and Adeptus Financiorum.
- Uses: Shared, for the global types and for the company list, which Scripts read and pass to the modules as input.
- Called by: Imperial Light, through the MainApp API (open decision 1).

## Open decisions

1. How Imperial Light gets its data. Recommended: MainApp runs a small local API that reads from Librarium, which keeps the module independence rule. Alternative: Imperial Light reads Librarium directly, which breaks the rule.
2. How scripts are started: manually from the command line, on a schedule, or both.
