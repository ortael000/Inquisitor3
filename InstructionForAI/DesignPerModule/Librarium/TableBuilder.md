# TableBuilder (Librarium)

Status: Tested · Scope: sentiment results · Design validated by the owner (recorded 2026-12-06) · Workbook ID: LIB-02 · Folder: `backend/Librarium/DatabaseInit/`
Module: [Librarium](Librarium.md)

## Purpose and scope

[`InitializeLibrarium.ts`](../../../backend/Librarium/DatabaseInit/InitializeLibrarium.ts) creates the SQLite database and initializes its tables. A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.

## Inputs, outputs, and types

`initializeLibrarium(databasePath: string): void` takes a file path and creates its parent directory as needed. The Emperor calls it before reading or writing.

## Logic and behavior

The connection waits up to 5 seconds when another connection holds the file. Version 2 creates the strict `sentiment_results` table within a transaction. All eleven columns match the required [Shared fields](../Shared/GlobalType.md#analysis-result-types). `windowDays` and `sourceCount` are integers and the remaining columns are text. `promptId`, `model`, and `rationale` must be nonblank. The primary key is `companyId`, `sector`, `analysisType`, `provider`, `runAt`, and `windowDays`. The SQLite `user_version` records the schema version. Reinitializing version 2 preserves data. Any other existing version, including a version 1 file from before `promptId` and `model` were added, raises an error: delete that file and initialize again. No version 1 data needed to be kept.

## Dependencies

- Writes to: The Database (LIB-01).
- Uses: GlobalType (SHR-01).

## Verification

Initialize twice around an intervening write and verify that the result survives.

On 2026-12-08, the initializer created the version 2 strict table with all eleven columns. Reinitializing preserved both stored sentiment windows.

## Open decisions

- Add the market-data table by migration once its shared record is defined.
