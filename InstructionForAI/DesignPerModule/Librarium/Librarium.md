# Librarium

Status: In design · Language: TypeScript · Database: SQLite · Root folder: `backend/Librarium/`

## Purpose

Stores the results of Auspex and Adeptus Financiorum and makes them available for retrieval. Only The Emperor calls it.

The local database, initializer, and read and write functions are tested for sentiment results. The market-data table and its operations are still in design.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| The Database | [Database.md](Database.md) | `Database/` | The SQLite database file. Not committed to Git. | LIB-01 |
| TableBuilder | [TableBuilder.md](TableBuilder.md) | `DatabaseInit/` | Creates the SQLite database and initializes tables that follow the types in GlobalType. | LIB-02 |
| Communication | [Communication.md](Communication.md) | `Communication/` | Groups reads and writes in one file per table. | LIB-03 |

## Rules

- A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.
- Communication functions accept and return GlobalType types, never raw database rows.
- Librarium functions shared across table files or components can live in `Helpers/`. Keep a helper used by only one table file with that table's functions.

## Dependencies

- Uses: GlobalType from Shared, including the `SENTIMENTS` list, and the `SECTORS` list from Value List. Both lists are read at runtime to check results.
- External: SQLite through Node's built-in `node:sqlite`. The project requires Node.js 22.18 or later, as stated in the root README. The sentiment storage workflow was first verified on Node 22.17.1, before the latest changes.

## Open decisions

1. Define the market-data table after Shared defines the market-data record.
2. Decide the backup approach before operating on production data.
