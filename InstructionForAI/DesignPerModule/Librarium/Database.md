# The Database (Librarium)

Status: Tested · Scope: all Librarium tables (sentiment results, market candles, company market sentiment data rows, news, call log, daily news sentiment) · Workbook ID: LIB-01 · Folder: `backend/Librarium/Database/`
Module: [Librarium](Librarium.md)

## Purpose and scope

The Emperor supplies the SQLite path. The default project location is `backend/Librarium/Database/librarium.sqlite`. Git ignores that path and its SQLite sidecar files. The file runs in WAL mode, set by TableBuilder, so reads do not block a write. A nightly dated copy (`librarium-YYYY-MM-DD.sqlite`) is written by `npm run backup:librarium` into a `backups/` folder next to the database, or `BACKUP_DIR`. The backup is the recovery copy, so copy that folder off the machine. The scheduling belongs to deployment.

## Inputs, outputs, and types

Not applicable: this component is the data store itself.

## Logic and behavior

Not applicable.

About 2 years of hourly and daily candles for 44 companies take about 16 MB. The candle table grows by roughly 10 MB a year at 44 companies and about 45 MB a year at 200.

## Dependencies

- Created by: TableBuilder (LIB-02).
- Read and written by: Communication (LIB-03).

## Verification

Verify that saved results survive closing and reopening the file and that Git ignores the default file and its sidecars.

## Open decisions

- Off-machine copy and retention of old backups, to be settled with deployment.
