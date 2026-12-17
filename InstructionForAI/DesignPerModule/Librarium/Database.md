# The Database (Librarium)

Status: Tested · Scope: all Librarium tables (sentiment results, market candles, global analysis rows, news, call log) · Design validated by the owner (recorded 2026-12-06) · Workbook ID: LIB-01 · Folder: `backend/Librarium/Database/`
Module: [Librarium](Librarium.md)

## Purpose and scope

The Emperor supplies the SQLite path. The default project location is `backend/Librarium/Database/librarium.sqlite`. Git ignores that path and its SQLite sidecar files. The file runs in WAL mode, set by TableBuilder, so reads do not block a write. A nightly dated copy (`librarium-YYYY-MM-DD.sqlite`) is written by `npm run backup` into a `backups/` folder next to the database, or `BACKUP_DIR`. The backup is the recovery copy, so copy that folder off the machine. The scheduling belongs to deployment.

## Inputs, outputs, and types

Not applicable: this component is the data store itself.

## Logic and behavior

Not applicable.

The first load of 2026-12-12 stored 150,288 hourly and 20,670 daily candles for 44 companies (about 2 years, 16 MB for the whole database at that date; about 45 MB on 2026-12-16 with news and global analysis rows). The candle table grows by roughly 10 MB a year at 44 companies and about 45 MB a year at 200.

## Dependencies

- Created by: TableBuilder (LIB-02).
- Read and written by: Communication (LIB-03).

## Verification

Verify that saved results survive closing and reopening the file and that Git ignores the default file and its sidecars.

On 2026-12-08, the default database was initialized and passed SQLite's integrity check. Results survived reopening, and Git ignored the database and SQLite sidecar paths. The verification rows were removed after the checks.

## Open decisions

- Off-machine copy and retention of old backups, to be settled with deployment.
