# TableBuilder (Librarium)

Status: Tested · Scope: sentiment results, market candles, and the global analysis table (schema version 7) · Workbook ID: LIB-02 · Folder: `backend/Librarium/DatabaseInit/`
Module: [Librarium](Librarium.md)

## Purpose and scope

[`InitializeLibrarium.ts`](../../../backend/Librarium/DatabaseInit/InitializeLibrarium.ts) creates the SQLite database and initializes its tables. A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.

## Inputs, outputs, and types

`initializeLibrarium(databasePath: string): void` takes a file path and creates its parent directory as needed. The Emperor calls it before reading or writing.

## Logic and behavior

The connection waits up to 5 seconds when another connection holds the file. The initializer creates the strict `sentiment_results` table in a new database. All eleven columns match the required [Shared fields](../Shared/GlobalType.md#analysis-result-types). `windowDays` and `sourceCount` are integers and the remaining columns are text. `promptId`, `model`, and `rationale` must be nonblank. The primary key is `companyId`, `sector`, `analysisType`, `provider`, `runAt`, and `windowDays`. New files and version 2 files also gain the version 3 `runAt` index. SQLite's `user_version` records the current schema version. The initializer accepts a fresh file or versions 2 through 7 and rejects other versions.

### Version 4: candle table

`market_candles` is added to the same database file, as a `STRICT, WITHOUT ROWID` table. Its columns match the [`Candle`](../Shared/GlobalType.md#candle-types) fields. `sentiment_results` is unchanged.

| Column | Rule |
| --- | --- |
| `companyId` | `TEXT NOT NULL` |
| `interval` | `TEXT NOT NULL`, one of the `CANDLE_INTERVALS` values |
| `startAt` | `TEXT NOT NULL` |
| `open`, `high`, `low`, `close` | `REAL NOT NULL`, greater than 0, `high` not below `low` |
| `volume` | `INTEGER NOT NULL`, 0 or more |

The primary key is `companyId`, `interval`, `startAt`. `startAt` holds the real UTC start for `1h` and the trading [date label](../Shared/GlobalType.md#candle-types) for `1d`. There is no sector column (`companyId` determines it) and no extra index. An index on (`interval`, `startAt`) is deferred until a query over a time range across companies needs it.

A fresh database or a version 2 or 3 database creates the candle table on its way to version 7.

### Global analysis table

`global_analysis_rows` is a `STRICT, WITHOUT ROWID` table in the same database file. Its columns match the [`GlobalAnalysisRow`](../Shared/GlobalType.md#global-analysis-row-types) fields.

| Column | Rule |
| --- | --- |
| `companyId` | `TEXT NOT NULL` |
| `interval` | `TEXT NOT NULL`, equal to `'1h'` |
| `startAt` | `TEXT NOT NULL` |
| `open`, `high`, `low`, `close` | `REAL NOT NULL`, greater than 0, `high` not below `low` |
| `volume` | `INTEGER NOT NULL`, 0 or more |
| `dailyVolume` | `INTEGER`, null or 0 or more |
| `sentiment1d`, `sentiment3d`, `sentiment14d` | `INTEGER`, null or one of the `SENTIMENT_SCORES` values |
| `sector` | `TEXT NOT NULL`, one of the `SECTORS` values |

The primary key is `companyId`, `interval`, `startAt`. There is no extra index. The `interval` rule is `'1h'` only, so a new candle length is a deliberate change to the rule. The score and sector lists are quoted from the shared lists, like the existing table rules.

A fresh database and upgrades from versions 2, 3, and 4 create an empty `global_analysis_rows` table with all three scores. [Communication](Communication.md#global-analysis-rows) fills it. For version 5, the initializer first renames `analysis_rows` in place. It adds the nullable `sentiment1d` column to the existing global analysis table in versions 5 and 6. Existing rows start with `NULL` in the new column. The migration and version update run in one transaction. Reinitializing version 7 preserves the stored data.

## Dependencies

- Writes to: The Database (LIB-01).
- Uses: GlobalType (SHR-01).

## Verification

Initialize twice around an intervening write and verify that the result survives.

The version 7 tests cover fresh initialization and upgrades from versions 2 through 6. The version 5 and 6 fixtures preserve the existing scores, initialize the 1-day score to `NULL`, and initialize again successfully.

On 2026-12-08, the initializer created the version 2 strict table (version 3 adds the `runAt` index; checked on a fresh and a reinitialized file) with all eleven columns. Reinitializing preserved both stored sentiment windows.

Version 4 is checked in [`MarketCandles.test.ts`](../../../backend/Librarium/Communication/MarketCandles.test.ts). On 2026-12-12 the default database was backed up and migrated from version 3 to 4; its 214 sentiment results were unchanged and the integrity check passed.

On 2026-12-13, [`MarketCandles.test.ts`](../../../backend/Librarium/Communication/MarketCandles.test.ts) and [`GlobalAnalysisRows.test.ts`](../../../backend/Librarium/Communication/GlobalAnalysisRows.test.ts) passed for version 5. A copy of the real database (150,288 hourly candles) was upgraded and filled, and the original was not touched.

For version 6, the tests cover fresh initialization, upgrades from versions 2 through 5, a second initialization, and invalid global analysis rows. A migration on a copy of the owner's database passed SQLite's integrity check and preserved all 150,288 global analysis rows, 170,958 market candles, and 676 sentiment results.

For version 4, verify a fresh file, a migration from version 3 and from version 2 with data kept, a second initialization, and that each column rule rejects a bad row.

## Open decisions

- None.
