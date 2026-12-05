# Communication (Librarium)

Status: In design · Workbook ID: LIB-03 · Proposed folder: `Librarium/Communication/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions to write records and read them back with filters, such as company, date range, or prompt. They accept and return GlobalType types, never raw database rows.

## Inputs, outputs, and types

Open.

## Logic and behavior

Open.

## Dependencies

- Reads and writes: The Database (LIB-01).
- Uses: GlobalType (SHR-01).
- Called by: Inquisitor Main MainApp (MAIN-01) and Scripts (MAIN-02).

## Verification

Open.

## Open decisions

- The first write and read functions and their filters.
- Behavior when a record already exists.
