# The Database (Librarium)

Status: Tested · Scope: sentiment results · Design validated by the owner (recorded 2026-12-06) · Workbook ID: LIB-01 · Folder: `backend/Librarium/Database/`
Module: [Librarium](Librarium.md)

## Purpose and scope

The Emperor supplies the SQLite path. The default project location is `backend/Librarium/Database/librarium.sqlite`. Git ignores that path and its SQLite sidecar files.

## Inputs, outputs, and types

Not applicable: this component is the data store itself.

## Logic and behavior

Not applicable.

## Dependencies

- Created by: TableBuilder (LIB-02).
- Read and written by: Communication (LIB-03).

## Verification

Verify that saved results survive closing and reopening the file and that Git ignores the default file and its sidecars.

On 2026-12-08, the default database was initialized and passed SQLite's integrity check. Results survived reopening, and Git ignored the database and SQLite sidecar paths. The verification rows were removed after the checks.

## Open decisions

- Backup approach, if any.
