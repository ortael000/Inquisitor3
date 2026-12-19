# TableBuilder (Librarium)

Status: Tested · Scope: sentiment results, market candles, company market sentiment data table, news tables, and call log (schema version 9). The data table's version 13 layout is Built (tested on a copy, not yet applied to the real database). The `daily_news_sentiment` table (schema version 11) is Built: the Auspex call, batch, Librarium functions, and Emperor script that fill it are built and tested with mocks but not yet run for real · Workbook ID: LIB-02 · Folder: `backend/Librarium/DatabaseInit/`
Module: [Librarium](Librarium.md)

## Purpose and scope

[`InitializeLibrarium.ts`](../../../backend/Librarium/DatabaseInit/InitializeLibrarium.ts) creates the SQLite database and initializes its tables. A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.

## Inputs, outputs, and types

`initializeLibrarium(databasePath: string): void` takes a file path and creates its parent directory as needed. The Emperor calls it before reading or writing.

## Logic and behavior

The connection waits up to 5 seconds when another connection holds the file. The initializer creates the strict `sentiment_results` table in a new database. All eleven columns match the required [Shared fields](../Shared/GlobalType.md#analysis-result-types). `windowDays` and `sourceCount` are integers and the remaining columns are text. `promptId`, `model`, and `rationale` must be nonblank. The primary key is `companyId`, `sector`, `analysisType`, `provider`, `runAt`, and `windowDays`. It has an index on `runAt`.

### Candle table

`market_candles` is a `STRICT, WITHOUT ROWID` table in the same database file. Its columns match the [`Candle`](../Shared/GlobalType.md#candle-types) fields. `sentiment_results` is unchanged.

| Column | Rule |
| --- | --- |
| `companyId` | `TEXT NOT NULL` |
| `interval` | `TEXT NOT NULL`, one of the `CANDLE_INTERVALS` values |
| `startAt` | `TEXT NOT NULL` |
| `open`, `high`, `low`, `close` | `REAL NOT NULL`, greater than 0, `high` not below `low` |
| `volume` | `INTEGER NOT NULL`, 0 or more |

The primary key is `companyId`, `interval`, `startAt`. `startAt` holds the real UTC start for `1h` and the trading [date label](../Shared/GlobalType.md#candle-types) for `1d`. There is no sector column (`companyId` determines it) and no extra index. An index on (`interval`, `startAt`) is deferred until a query over a time range across companies needs it.

### Company market sentiment data table

`company_market_sentiment_data_table` is a `STRICT, WITHOUT ROWID` table in the same database file. Its columns match the [`CompanyMarketSentimentDataRow`](../Shared/GlobalType.md#company-market-sentiment-data-row-types) fields.

| Column | Rule |
| --- | --- |
| `companyId` | `TEXT NOT NULL` |
| `interval` | `TEXT NOT NULL`, equal to `'1h'` |
| `startAt` | `TEXT NOT NULL` |
| `open`, `high`, `low`, `close` | `REAL NOT NULL`, greater than 0, `high` not below `low` |
| `volume` | `INTEGER NOT NULL`, 0 or more |
| `volumeDaily` | `INTEGER`, null or 0 or more |
| `sentimentBasic7d` | `INTEGER`, null or one of the `SENTIMENT_SCORES` values |
| `sentimentNews1d` | `INTEGER`, null or one of the `SENTIMENT_SCORES` values. Not loaded yet: always null. |
| `sector` | `TEXT NOT NULL`, one of the `SECTORS` values |

The primary key is `companyId`, `interval`, `startAt`. There is no extra index. The `interval` rule is `'1h'` only, so a new candle length is a deliberate change to the rule. The score and sector lists are quoted from the shared lists, like the existing table rules.

[Communication](Communication.md#company-market-sentiment-data-rows) fills it.

### News tables and call log

Three tables in the same file. Columns match [`StoredNews`](../Shared/GlobalType.md#news-types) and [`CallLog`](../Shared/GlobalType.md#call-log-types).

`news_items` is a `STRICT` table, one row per stored news item.

| Column | Rule |
| --- | --- |
| `id` | `INTEGER PRIMARY KEY`, assigned by SQLite. |
| `title`, `source`, `summaryEn` | `TEXT NOT NULL`, nonblank. |
| `url` | `TEXT NOT NULL`. |
| `normalizedUrl` | `TEXT NOT NULL UNIQUE`. An insert with an existing value is ignored. |
| `publishedAt` | `TEXT NOT NULL`, UTC timestamp. |
| `publishedPrecision` | `TEXT NOT NULL`, `minute` or `day`. Default `day`. A date-only time is stored as noon UTC (`YYYY-MM-DDT12:00:00.000Z`) with precision `day`. |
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

### Daily news sentiment table

`daily_news_sentiment` is a `STRICT, WITHOUT ROWID` table: one rating per company, UTC day, latest collection time of the articles read, and article count, made from the stored news. A day can therefore be rated several times. Columns match [`DailyNewsSentiment`](../Shared/GlobalType.md#daily-news-sentiment-types).

| Column | Rule |
| --- | --- |
| `companyId` | `TEXT NOT NULL` |
| `sector` | `TEXT NOT NULL`, one of the `SECTORS` values |
| `day` | `TEXT NOT NULL`, `YYYY-MM-DD` format |
| `sentiment` | `TEXT NOT NULL`, one of the `SENTIMENTS` values |
| `rationale` | `TEXT NOT NULL`, nonblank |
| `latestCollectedAt` | `TEXT NOT NULL`, UTC timestamp, not later than `runAt` |
| `articleCount` | `INTEGER NOT NULL`, greater than 0 |
| `provider` | `TEXT NOT NULL` |
| `model` | `TEXT NOT NULL`, nonblank |
| `runAt` | `TEXT NOT NULL`, UTC timestamp. Informational, not part of the key |

The primary key is `companyId`, `day`, `latestCollectedAt`, `articleCount`. [Communication](Communication.md#daily-news-sentiment) reads and writes the table.

### Schema version and upgrades

SQLite's `user_version` records the schema version, currently 13. The initializer accepts a fresh file or any version from 2 to 13 and rejects other versions. An older file is upgraded in one transaction to the current schema without losing stored rows, except the derived data table (see version 13). Version 11 changed the key of `daily_news_sentiment`: a version 10 file has its old table dropped and replaced by the new, empty one (it held only trial rows); every other table is untouched. Version 13 drops the older data table (`global_analysis_rows`, or `analysis_rows`) and creates the empty `company_market_sentiment_data_table`; `npm run run:global-analysis` fills it again from the candles and sentiment results. Reinitializing a current file preserves the stored data.

## Dependencies

- Writes to: The Database (LIB-01).
- Uses: GlobalType (SHR-01).

## Verification

Tests: [`InitializeLibrarium.test.ts`](../../../backend/Librarium/DatabaseInit/tests/InitializeLibrarium.test.ts), [`MarketCandles.test.ts`](../../../backend/Librarium/Communication/tests/MarketCandles.test.ts), and [`CompanyMarketSentimentDataRow.test.ts`](../../../backend/Librarium/Communication/tests/CompanyMarketSentimentDataRow.test.ts).

- A fresh file creates every table.
- Each older version from 2 to 9 upgrades to the current version with its rows kept.
- A version 9 file gains `daily_news_sentiment`, whose rules reject a bad day, a blank rationale, a zero `articleCount`, a `latestCollectedAt` later than `runAt`, and a duplicate key; the same day with another latest collection time or count is accepted.
- A version 10 file with an old-key table and a row ends with an empty new table and its other tables' rows intact.
- A second initialization, including after an intervening write, keeps the data.
- Each column rule rejects a bad row, including another `publishedPrecision`.
- Before upgrading the real database, back it up, run the upgrade on a copy, and check SQLite's integrity check and row counts.

## Open decisions

- None.
