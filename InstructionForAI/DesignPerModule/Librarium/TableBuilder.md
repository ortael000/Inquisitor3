# TableBuilder (Librarium)

Status: In design · Workbook ID: LIB-02 · Proposed folder: `Librarium/TableBuilder/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions that create and initialize the tables. A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.

## Inputs, outputs, and types

Open.

## Logic and behavior

Open.

## Dependencies

- Writes to: The Database (LIB-01).
- Uses: GlobalType (SHR-01).

## Verification

Open.

## Open decisions

- The first tables: probably one for Auspex results and one for market data.
- How table changes are handled once data exists: rebuild or migrate.
- SQLite library.
