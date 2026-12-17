# TableBuilder (Librarium)

Status: Tested · Scope: sentiment results, market candles, and the global analysis table (schema version 7); news tables and call log (schema version 8) and publication precision (schema version 9) Tested 2026-12-16 · Workbook ID: LIB-02 · Folder: `backend/Librarium/DatabaseInit/`
Module: [Librarium](Librarium.md)

## Purpose and scope

[`InitializeLibrarium.ts`](../../../backend/Librarium/DatabaseInit/InitializeLibrarium.ts) creates the SQLite database and initializes its tables. A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.

## Inputs, outputs, and types

`initializeLibrarium(databasePath: string): void` takes a file path and creates its parent directory as needed. The Emperor calls it before reading or writing.

## Logic and behavior

The connection waits up to 5 seconds when another connection holds the file. The initializer creates the strict `sentiment_results` table in a new database. All eleven columns match the required [Shared fields](../Shared/GlobalType.md#analysis-result-types). `windowDays` and `sourceCount` are integers and the remaining columns are text. `promptId`, `model`, and `rationale` must be nonblank. The primary key is `companyId`, `sector`, `analysisType`, `provider`, `runAt`, and `windowDays`. New files and version 2 files also gain the version 3 `runAt` index. SQLite's `user_version` records the current schema version. The initializer accepts a fresh file or versions 2 through 9 and rejects other versions.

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

A fresh database or a version 2 or 3 database creates the candle table during its upgrade.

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

A fresh database and upgrades from versions 2, 3, and 4 create an empty `global_analysis_rows` table with all three scores. [Communication](Communication.md#global-analysis-rows) fills it. For version 5, the initializer first renames `analysis_rows` in place. It adds the nullable `sentiment1d` column to the existing global analysis table in versions 5 and 6. Existing rows start with `NULL` in the new column. The migration and version update run in one transaction. Reinitializing a current file preserves the stored data.

### Version 8: news tables and call log

Version 8 adds three tables to the same file. Columns match [`StoredNews`](../Shared/GlobalType.md#news-types) and [`CallLog`](../Shared/GlobalType.md#call-log-types). Existing tables are unchanged, and a version 2 to 7 file upgrades without losing data.

`news_items` is a `STRICT` table, one row per stored news item.

| Column | Rule |
| --- | --- |
| `id` | `INTEGER PRIMARY KEY`, assigned by SQLite. |
| `title`, `source`, `summaryEn` | `TEXT NOT NULL`, nonblank. |
| `url` | `TEXT NOT NULL`. |
| `normalizedUrl` | `TEXT NOT NULL UNIQUE`. An insert with an existing value is ignored. |
| `publishedAt` | `TEXT NOT NULL`, UTC timestamp. |
| `publishedPrecision` | `TEXT NOT NULL`, `minute` or `day` (version 9). Default `day`. |
| `sourceType` | `TEXT NOT NULL`, one of the `SOURCE_TYPES` values. |
| `language` | `TEXT NOT NULL`. |
| `sector` | `TEXT NOT NULL`, one of the `SECTORS` values. |
| `queriedCompanyId` | `TEXT`, null or a company ID. |
| `fullText` | `TEXT`, null when not fetched. |
| `fetchStatus` | `TEXT NOT NULL`, one of the `NEWS_FETCH_STATUSES` values. |
| `fetchError` | `TEXT`, null unless the fetch failed. |
| `collectedAt` | `TEXT NOT NULL`, UTC timestamp. |

`news_item_companies` links an item to each company it mentions: `newsId` (`INTEGER NOT NULL`, refers to `news_items.id`) and `companyId` (`TEXT NOT NULL`). The primary key is `newsId`, `companyId`. It is `STRICT, WITHOUT ROWID`.

`call_log` is a `STRICT` table, one row per call attempt.

| Column | Rule |
| --- | --- |
| `id` | `INTEGER PRIMARY KEY`, assigned by SQLite. |
| `runAt` | `TEXT NOT NULL`, UTC timestamp. |
| `callType` | `TEXT NOT NULL`, one of the `CALL_TYPES` values. |
| `companyId`, `sector` | `TEXT`, each null or set. A check requires at least one of them to be set. `sector` is one of the `SECTORS` values. |
| `ok` | `INTEGER NOT NULL`, 0 or 1. |
| `errorMessage` | `TEXT`, null unless the call failed. |
| `details` | `TEXT NOT NULL`, a JSON object. |

`call_log` has an index on `callType`, `runAt`. A repeated call gets its own row, so there is no uniqueness rule. [Communication](Communication.md#news-items-and-call-log) writes these tables.

### Version 9: publication time

A version 8 file gains the `publishedPrecision` column, and each date-only `publishedAt` becomes noon UTC of that date (`YYYY-MM-DDT12:00:00.000Z`) with precision `day`. The change and the version update run in one transaction. A fresh or older file creates `news_items` directly in this form. The tests cover the version 8 upgrade, a second initialization, and rejection of another precision.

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

Version 8 is checked in [`InitializeLibrarium.test.ts`](../../../backend/Librarium/DatabaseInit/InitializeLibrarium.test.ts): a fresh file, upgrades from versions 7 and 2 with rows kept, a second initialization, and each column rule. On 2026-12-16 a copy of the real database went from version 7 to 8 with SQLite's integrity check passing and unchanged row counts (1,046 sentiment results, 257,749 candles, 150,288 global analysis rows). The real database was then backed up and upgraded by the first news run.

For version 4, verify a fresh file, a migration from version 3 and from version 2 with data kept, a second initialization, and that each column rule rejects a bad row.

## Open decisions

- None.
