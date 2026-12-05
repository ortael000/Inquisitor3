# Librarium

Status: In design · Language: TypeScript · Database: SQLite · Proposed root folder: `Librarium/`

## Purpose

Stores the results of Auspex and Adeptus Financiorum and makes them available for retrieval. Only Inquisitor Main calls it.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| The Database | [Database.md](Database.md) | `Database/` | The SQLite database file. Not committed to Git. | LIB-01 |
| TableBuilder | [TableBuilder.md](TableBuilder.md) | `TableBuilder/` | Functions that create and initialize the tables. The table structure must follow the types in GlobalType. | LIB-02 |
| Communication | [Communication.md](Communication.md) | `Communication/` | Functions to write records and read them back with filters, such as company, date range, or prompt. | LIB-03 |

## Rules

- A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.
- Communication functions accept and return GlobalType types, never raw database rows.

## Dependencies

- Uses: GlobalType from Shared (types only).
- External: SQLite through a Node library (open).

## Open decisions

1. First tables: probably one for Auspex results and one for market data.
2. How table changes are handled once data exists: rebuild or migrate.
3. SQLite library.
4. Location of the database file.
