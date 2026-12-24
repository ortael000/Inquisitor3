# Communication (Librarium)

Status: Tested · Scope: sentiment results, market candles, company market sentiment data rows, news items, and call log; daily news sentiment Built (built and tested with mocks, not yet run with the real DeepSeek API) · Workbook ID: LIB-03 · Folder: `backend/Librarium/Communication/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions to write records and read them back with filters, such as company, date range, or prompt. They accept and return GlobalType types, never raw database rows.

Each table has one file in `Communication/` for its reads and writes. [`CompanySentimentBasicResult.ts`](../../../backend/Librarium/Communication/CompanySentimentBasicResult.ts) owns the operations for `company_sentiment_basic_result_table`. [`MarketCandle.ts`](../../../backend/Librarium/Communication/MarketCandle.ts) owns those for `market_candle_table`. [`CompanyMarketSentimentDataRow.ts`](../../../backend/Librarium/Communication/CompanyMarketSentimentDataRow.ts) owns those for `company_market_sentiment_data_table`, and [`refreshCompanyMarketSentimentDataRow.ts`](../../../backend/Librarium/Communication/refreshCompanyMarketSentimentDataRow.ts) runs the whole refresh. [`NewsItem.ts`](../../../backend/Librarium/Communication/NewsItem.ts) writes `news_item_table` and `news_item_company_table`, and [`CallLog.ts`](../../../backend/Librarium/Communication/CallLog.ts) writes `call_log_table`. `insertCallLog(database, log)` adds an entry on an open connection, so a caller can include it in its own transaction. [`BackupLibrarium.ts`](../../../backend/Librarium/Communication/BackupLibrarium.ts) writes the dated backup copy.

## Inputs, outputs, and types

- `saveCompanySentimentBasicResult(databasePath: string, results: readonly CompanySentimentBasicResult[]): void` takes a batch of complete assessments. An empty batch returns immediately.
- `findCompanySentimentBasicResult(databasePath: string, filters: CompanySentimentBasicResultFilters): CompanySentimentBasicResult[]` accepts optional start (`from`), end (`to`), `latest`, and `limit` filters, and the other optional filters defined in [Shared](../Shared/GlobalType.md#analysis-result-types).
- `backupLibrarium(databasePath: string, backupDir: string, now?: Date): string` writes a consistent copy named `librarium-YYYY-MM-DD.sqlite` (UTC date) with `VACUUM INTO` and returns its path. It throws if that day's file already exists. `npm run backup:librarium` calls it for the default database.

## Logic and behavior

Call initialization before using these functions. Each batch write uses one transaction. A repeated identical result succeeds without inserting another row. A different payload at the same primary key throws and preserves the original. Any write failure rolls back the entire batch.

Reads reject an invalid timestamp, a start that is not earlier than the end, or a limit that is not a positive whole number. With `latest`, they keep only the newest row per company and window (ties broken by the remaining key fields) after the other filters apply, and `limit` caps the rows returned. They combine the date range and any other supplied filters with AND, order by newest run first, and return an empty array when nothing matches. A range wider than the stored data returns the results that exist. Ties are ordered by the remaining primary key fields. Reads check every returned row: nonblank text fields, a sector from `SECTORS`, the `sentiment` analysis type, a valid UTC run time, a positive whole-number window, an allowed sentiment, and a nonnegative whole-number source count. The first invalid row stops the read with an error naming its company, run time, and window, and what is wrong, for example `Invalid stored result (nvidia, 2026-12-06T10:00:00.000Z, 3 days): unknown sector "banking".` Every connection waits up to 5 seconds when another connection holds the file, instead of failing at once. Every function closes its connection before returning.

### Market candles

Inputs and outputs use the [Shared candle types](../Shared/GlobalType.md#candle-types).

- `saveMarketCandle(databasePath: string, candles: readonly Candle[]): void` writes a batch in one transaction. A candle whose primary key exists **overwrites** `open`, `high`, `low`, `close`, and `volume`, because Yahoo can revise recent volume. One exception: a new `volume` of 0 keeps the stored volume, because Yahoo can send 0 for a volume it gave before. This differs on purpose from sentiment results, where a different payload at the same key throws. An empty batch returns immediately. An invalid candle or a database error rolls back the whole batch and throws. Saving the same candles again is harmless.
- `findMarketCandleLastTime(databasePath: string, interval: CandleInterval): Map<string, string>` returns, in one query, each `companyId` with its newest stored `startAt` for that interval. Companies with no rows are absent; an empty table gives an empty map. It is implemented with one primary key lookup per stored company (stepping from one `companyId` to the next), not a scan of the whole table.

Both follow the sentiment conventions: the caller runs `initializeLibrarium` first, a connection waits up to 5 seconds, and it is closed before returning. There is no function that reads candles for display, because nothing needs one yet.

### Company market sentiment data rows

Inputs and outputs use the [Shared company market sentiment data row types](../Shared/GlobalType.md#company-market-sentiment-data-row-types). The table is derived data: every row can be rebuilt from `market_candle_table`, `company_sentiment_basic_result_table`, and `company_sentiment_news_result_table`, and only the gap is recomputed.

- `findMarketCandle(databasePath: string, companyId: string, interval: CandleInterval, from?: string): Candle[]` (in `MarketCandle.ts`) returns the stored candles of one company and interval with `startAt` at or after `from`, oldest first. Without `from` it returns all of them. This is the first candle read, and it settles the earlier open decision on reading candles.
- `buildCompanyMarketSentimentDataRows({ company, candles, dailyCandles, sentimentsBasic7d, sentimentsNews1d }): CompanyMarketSentimentDataRow[]` is pure: no database access. `candles` are the 1h candles, `dailyCandles` the 1d candles, and `sentimentsBasic7d` (`readonly CompanySentimentBasicResult[]`) holds the company's 7-day runs and `sentimentsNews1d` (`readonly CompanySentimentNewsResult[]`) its daily news ratings. It returns one row per 1h candle, oldest first. Lists need not be sorted.
- `findCompanyMarketSentimentDataRows(databasePath: string, filters: CompanyMarketSentimentDataRowFilters): CompanyMarketSentimentDataRow[]` is read-only and returns stored rows newest candle first. It filters by company, sector, and candle time (`from` inclusive, `to` exclusive), keeps only the newest candle per company with `latest`, and caps the rows with `limit`. It rejects an invalid time, a start not before the end, or a limit that is not a positive whole number, and stops with an error naming the row when a stored row is invalid.
- `saveCompanyMarketSentimentDataRows(databasePath: string, rows: readonly CompanyMarketSentimentDataRow[]): void` writes a batch in one transaction. A row whose primary key exists is overwritten, like candles. An empty batch returns immediately. An invalid row or a database error rolls back the whole batch and throws.
- `findCompanyMarketSentimentDataRowGaps(databasePath: string, companyIds: readonly string[], overlapDays: number): Map<string, string | null>` is read-only. Each company that has `1h` candles appears in the map with the `from` timestamp to recompute from, or `null` meaning rebuild everything. A company without candles is absent.
- `refreshCompanyMarketSentimentDataRows(databasePath: string, options: { companies: readonly Company[]; overlapDays: number; full: boolean }): number` runs the refresh and returns the number of rows written. `buildCompanyMarketSentimentDataRows`, `saveCompanyMarketSentimentDataRows`, and `findCompanyMarketSentimentDataRowGaps` live in `CompanyMarketSentimentDataRow.ts`, because only this table uses them. `refreshCompanyMarketSentimentDataRows` is in its own file.

#### Which sentiment applies to a candle

One rule for both kinds, with a different time for each: `sentimentBasic7d` (7-day runs of `company_sentiment_basic_result_table`) is placed at the run time `runAt`. `sentimentNews1d` (ratings of `company_sentiment_news_result_table`, of any rated day) is placed at `latestPublishedAt`, the publication time of the latest article it read, not at the time it was rated. The candle `[s, s + 1h)` of a company takes that company's latest run of the kind placed at or before `s + 1h`. If there is none, the value is `null`, and the candle is still kept.

- A rating placed during a candle counts for that candle; of two, the later wins. Ratings placed at the same time are ordered by rated day, then by `runAt`. Several ratings of the same day are therefore all visible: each applies from the candle that contains its `latestPublishedAt`. A day rated long after it happened lands on its own day, not on the day of the run.
- No expiry: the last known score is carried forward until a newer run exists, so an old score can look current when runs stop. A query that needs fresh scores only has to check the run dates in the source tables.
- The score comes from `SENTIMENT_SCORES`. The run's `sector` is ignored: runs are matched by `companyId`, and the row's `sector` is the company's canonical sector.
- News ratings are read with `findCompanySentimentNewsResults` (in `CompanySentimentNewsResult.ts`). The refresh always reads all the ratings of the company for news, because their order by `latestPublishedAt` differs from their order by `runAt`.

`volumeDaily` is the `volume` of the `1d` candle whose `startAt` equals `tradingDate(candle.startAt, company.exchange)`, or `null` when none is stored.

#### Which rows are recomputed (the gap)

`findCompanyMarketSentimentDataRowGaps` compares `company_market_sentiment_data_table` with `market_candle_table` for each company. It returns `null` (rebuild everything) when no row is stored, or when the number of stored rows differs from the number of `1h` candles, which catches holes in the middle. Otherwise it returns the newest stored `startAt` minus `overlapDays` days.

That tail covers three things without another check. Candles re-fetched by the market data script are overwritten with their revised values. Today's daily volume, still partial when stored, is corrected. A basic sentiment run saved since the last refresh has a `runAt` later than the newest stored candle, so it falls inside the tail and the later candles pick it up. A news rating is placed by `latestPublishedAt`, so it only reaches the tail when its articles are recent. The Emperor passes the same overlap (5 days) as the market data script. A sentiment run or rating placed before the tail (for example historical days rated later), or a `--full` candle reload, is picked up by `full: true`, which treats every company as `null`. After rating historical days, rebuild with the `--full` rows run: the tail recompute covers recent days only.

`refreshCompanyMarketSentimentDataRows` then, for each company in the gap map, reads the candles from `from` (`findMarketCandle`), the daily candles from the trading date of `from`, and, for both kinds, the runs from `from` plus the latest run before `from` (`to: from`, `limit: 1`), so the first recomputed candle does not lose its sentiment. It builds the rows, saves them in one transaction per company, and returns the total. A failure throws with the company ID. The rows already saved stay valid and the next run retries the failed company, because its newest stored time did not move.

### News items and call log

- `saveCompanyNewsCollection(databasePath: string, items: readonly NewsItemNew[], log: NewCallLog): { insertedCount: number; duplicateCount: number }` writes one company's items, their company links, and its call log row in one transaction. An article whose `normalizedUrl` is already stored is not stored again and keeps its first content, but its missing company links are added. `duplicateCount` counts those articles. The logged `details` receive `insertedCount`, and those articles are added to their `duplicateCount`. Any failure rolls back everything.
- `readNewsItemText(databasePath: string): NewsItemText[]` returns `id`, `queriedCompanyId`, `source`, `url`, `title`, `summaryEn`, `language`, and `fullText` of the items that have a full text. It opens the file read-only.
- `updateNewsItemText(databasePath: string, updates: readonly NewsItemTextUpdate[]): void` writes all corrections in one transaction: a new `fullText` alone, or `fullText` `null` with `fetchStatus` `error` and its `fetchError`.
- `saveCallLog(databasePath: string, log: NewCallLog): number` adds one row on its own, with `details` stored as JSON text, and returns its id.

`publishedAt` is a UTC timestamp and `publishedPrecision` is stored with it (schema version 9). The types are in [Shared](../Shared/GlobalType.md#news-types). There is no read function for these tables yet.

### Daily news sentiment

[`CompanySentimentNewsResult.ts`](../../../backend/Librarium/Communication/CompanySentimentNewsResult.ts):

- `findCompanySentimentNewsPending(databasePath, today, { maxArticles = 30, includeToday = true }): { companyId, day, articles: NewsItemStored[] }[]` reads the database (read-only). A company-day is a company linked to articles (`news_item_company_table`) whose UTC publication day (first 10 characters of `publishedAt`) is up to and including `today` (UTC `YYYY-MM-DD`) by default (`includeToday: false` keeps only days before it). The current day creates a new row only when its (`latestCollectedAt`, `articleCount`) pair changes. Each keeps its `maxArticles` most recent articles (`publishedAt` then `id`, newest first, `MAX_ARTICLES_PER_DAY` by default). It is returned only when no stored rating for that company and day has the same `latestCollectedAt` (the [latest](../Shared/Helpers.md) `collectedAt` of the kept articles) and `articleCount` as the kept articles. So a day is rated again when a newer article is collected or the count changes, and not otherwise. Articles are complete `NewsItemStored` (with `companyIds` from the link table). Order: day, then company ID.
- `saveCompanySentimentNewsResult(databasePath, results: readonly CompanySentimentNewsResult[]): void` checks every result (day format, UTC `latestCollectedAt` and `latestPublishedAt` not later than the UTC `runAt`, positive whole `articleCount`, nonblank rationale and model; a bad one throws `RangeError` and nothing is saved), then inserts all in one transaction. Rows are never replaced: a result with the same company, day, `latestCollectedAt`, and `articleCount` as a stored one throws a clear error and nothing is saved. An empty list does nothing.

## Dependencies

- Reads and writes: The Database (LIB-01).
- Uses: GlobalType (SHR-01) and Value List (SHR-02), whose `SECTORS` list checks the sector of each stored row, whose `COMPANIES` supply each company's exchange and sector, and whose `EXCHANGE_TIME_ZONES` feed `tradingDate` (SHR-03).
- Read by: The Emperor MainApp (EMP-01).
- Called by The Emperor Scripts (EMP-02), which runs `refreshCompanyMarketSentimentDataRows`.

## Verification

For sentiment results, verify readback, empty input, identical retries, and rollback when a later row conflicts or fails a database constraint, and that the single-result function keeps its duplicate handling.

Verify rationale, prompt ID, and model round-tripping, the prompt ID filter, persistence after reopening, distinct results per window, inclusive start and exclusive end filters, and both duplicate-write cases. Verify that a missing or invalid start or end, or a start not earlier than the end, is rejected, and that a range wider than the stored data returns the stored results. Verify that a stored row with an unknown sector or another invalid field stops the read with a message naming the row.

The candle checks run in [`MarketCandle.test.ts`](../../../backend/Librarium/Communication/tests/MarketCandle.test.ts). For candles, verify readback, empty input, overwrite of an existing key, a stored volume kept when the new one is 0, an identical repeat, rollback of a batch with one invalid candle, and `findMarketCandleLastTime` with several companies, both intervals, and an empty table.

The news checks run in [`NewsItem.test.ts`](../../../backend/Librarium/Communication/tests/NewsItem.test.ts) and [`CallLog.test.ts`](../../../backend/Librarium/Communication/tests/CallLog.test.ts) and cover an article stored once, missing company links added, a new log row on each rerun, items, links, and log rolled back together, one row per logged call, and rejection of a log with neither company nor sector.

The company market sentiment data row checks run in [`CompanyMarketSentimentDataRow.test.ts`](../../../backend/Librarium/Communication/tests/CompanyMarketSentimentDataRow.test.ts) and [`refreshCompanyMarketSentimentDataRow.test.ts`](../../../backend/Librarium/Communication/tests/refreshCompanyMarketSentimentDataRow.test.ts) . They cover, on a small temporary database:
- a candle before the first run keeps `null`;
- the worked example of 17 December for both kinds;
- two runs inside one candle take the later;
- runs of other windows are ignored;
- a missing daily candle gives `null`, and a hourly candle just after midnight UTC finds the right New York day;
- a second refresh leaves the stored rows unchanged;
- a re-fetched candle with a changed volume is corrected;
- a new run inside the tail changes only later candles and keeps the earlier ones;
- a deleted middle row triggers a full rebuild of that company;
- `full: true` rebuilds everything;
- an invalid row rolls back its batch;
- a company that fails stops the refresh with its ID, and the companies saved before it stay.

## Open decisions

- None.
