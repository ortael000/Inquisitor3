# TableBuilder (Librarium)

Status: Built for sentiment results · Workbook ID: LIB-02 · Folder: `backend/Librarium/TableBuilder/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions that create and initialize the tables. A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.

## Inputs, outputs, and types

`initializeLibrarium(databasePath: string): void` takes a file path and creates its parent directory as needed. Inquisitor Main calls it before reading or writing.

## Logic and behavior

Version 1 creates the strict `sentiment_results` table within a transaction. All nine columns match the required [Shared fields](../Shared/GlobalType.md#analysis-result-types). `windowDays` and `sourceCount` are integers and the remaining columns are text. The primary key is `companyId`, `sector`, `analysisType`, `provider`, `runAt`, and `windowDays`. The SQLite `user_version` records the schema version. Reinitializing version 1 preserves data and an unsupported version raises an error.

## Dependencies

- Writes to: The Database (LIB-01).
- Uses: GlobalType (SHR-01).

## Verification

Initialize twice around an intervening write and verify that the result survives.

## Open decisions

- Add the market-data table by migration once its shared record is defined.
