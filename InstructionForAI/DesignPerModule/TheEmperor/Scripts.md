# Scripts (The Emperor)

Status: Tested · Scope: market data, sector sentiment, global analysis, and news collection scripts · Workbook ID: EMP-02 · Folder: `backend/TheEmperor/Scripts/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Manual scripts run sector sentiment research and store the successful results in Librarium. A [market data script](#market-data-script) updates the stored candles.

- `runSectorAnalysis.ts` runs the sentiment batch for the sector given by `--sector`, which must be in `SECTORS`. It replaces the per-sector scripts.
- The scripts sit in five folders: `sentiment/` (`runSectorAnalysis.ts`, `runAndSaveAnalysis.ts`), `market/` (`runMarketDataUpdate.ts` and its test, `updateMarketData.ts`), `analysis/` (`runGlobalAnalysisRowsRefresh.ts`), `data/` (`runLibrariumBackup.ts`, `exportSentimentCsv.ts`), and `news/` (`runNewsCollection.ts`, `cleanStoredNewsTexts.ts`, and their tests).
- The npm scripts `sentiment:sector:ai`, `sentiment:sector:it`, `sentiment:sector:automotive`, `sentiment:sector:semiconductors`, `sentiment:sector:defense`, and `api` launch this command with the matching `--sector` and the local API with `--env-file=backend/.env.local`. Node 24 is pinned in `.nvmrc` and `engines`. `sentiment:all` chains the five sector scripts with `&&`, so it runs them one after another, saves each sector as it finishes, and stops at the first one that fails.
- `runLibrariumBackup.ts` (`npm run backup [folder]`) writes a dated copy `librarium-YYYY-MM-DD.sqlite` of the database through Librarium's `backupLibrarium`. The folder is the argument, else `BACKUP_DIR`, else `backups/` beside the database. It prints the file written and fails if that day's file exists.
- `runNewsCollection.ts` (`npm run run:news`) is described in [News collection script](#news-collection-script).
- `cleanStoredNewsTexts.ts` (`npm run clean:news-texts`) is described in [Stored text cleanup script](#stored-text-cleanup-script).
- `exportSentimentCsv.ts` (`npm run export:csv [file]`) writes every stored sentiment result as CSV, one column per `SentimentResult` field, to the file given or to standard output. It reads the database from the Config path and takes no filters.
- Each sentiment command calls [`runAndSaveAnalysis`](../../../backend/TheEmperor/Scripts/sentiment/runAndSaveAnalysis.ts) with its Auspex runner and Librarium save function.

## Inputs, outputs, and types

- One required command-line argument, `--sector <sector>`, and no return value. An unknown or missing sector prints the allowed values and exits with code 1 before any call. The script uses the configured `DEEPSEEK_API_KEY` and Librarium's default local database.
- The helper takes `run: AnalysisRunner<TResult>` and `save: (databasePath: string, results: readonly TResult[]) => void`, where `TResult` extends the [Shared `AnalysisResult` type](../Shared/GlobalType.md#analysis-result-types). The sentiment commands use `SentimentResult` for both functions.
- The helper returns `Promise<number>` with the number of results passed to storage after a successful save. This count includes identical results that Librarium already has.
- The command prints the number of results passed to storage after the save succeeds and exits with code 0. If initialization, the runner itself, or storage throws, the command prints the error and exits with code 1.

## Logic and behavior

The helper initializes the default local database before invoking the supplied runner, passes the returned results and database path to the supplied saver, and returns the result count. Initialization, runner, and save errors propagate to the command.

The command supplies `() => runSentimentBatch(sector)` and `saveSentimentResults`. Auspex owns company selection and the 1-, 3-, and 14-day defaults. Librarium owns the table and rolls back a failed batch write. If every research call fails, the script processes zero results and exits successfully.

Run the Semiconductors & Hardware Technology sector from the repository root with the DeepSeek key in `backend/.env.local`.

```powershell
node --env-file=backend/.env.local backend/TheEmperor/Scripts/sentiment/runSectorAnalysis.ts --sector semiconductors-hardware
```

The batch takes a `Sector` and optional windows and returns `Promise<SentimentResult[]>`. A fully successful hardware run processes 60 results across the three default windows.

Run the Military Weapons & Defense Manufacturing sector with the same configuration.

```powershell
node --env-file=backend/.env.local backend/TheEmperor/Scripts/sentiment/runSectorAnalysis.ts --sector defense-weapons-us-europe
```

With the same default windows, a fully successful defense run processes 60 results for 13 U.S. and seven European companies.

## Market data script

npm script `run:market`. [`runMarketDataUpdate.ts`](../../../backend/TheEmperor/Scripts/market/runMarketDataUpdate.ts) reads the options and sets the exit code; [`updateMarketData.ts`](../../../backend/TheEmperor/Scripts/market/updateMarketData.ts) runs the workflow as `updateMarketData({ databasePath: string, companies: readonly Company[], full: boolean }): Promise<number>` and returns the number of failures.

### Inputs, outputs, and types

The arguments are `--company <companyId>` (optional) and `--full` (optional, requires `--company`). There is no return value.

- `npm run run:market` updates every company in `COMPANIES`.
- `npm run run:market -- --company <companyId>` updates one.
- `npm run run:market -- --company <companyId> --full` fetches the maximum history (727 days) of that company for both intervals, ignoring the stored last time, and overwrites what it receives. It repairs old holes and price jumps left by a stock split. Rows older than 727 days, or that Yahoo no longer returns, stay as they are.

An unknown `companyId` prints the allowed values, and `--full` without `--company` prints an error. Both exit with code 1 before any call.

### Logic and behavior

1. Initialize Librarium on the database path from the Emperor config.
2. For each interval in `CANDLE_INTERVALS` (`1h`, then `1d`):
   1. Read `findLastCandleTimes(path, interval)`.
   2. Build one `CandleRequest` per selected company. `from` is its newest stored `startAt` minus the overlap of 5 days (one constant for both intervals; for `1d` counted from the date label). `from` is absent with `--full` or when the company has no data, so the same script does the first load and fills a newly added company.
   3. Call `fetchCandleBatch(requests)`.
   4. Group `results` by `companyId` into temporary lists in memory and call `saveCandles` once per company, so each company is its own all-or-nothing transaction. A database error is recorded as that company's failure and does not block the others.
   5. Print the number of candles saved and every failure, from fetching or saving, with its reason.

Exit code 1 if any company failed or if initialization or reading the last times throws, otherwise 0. A failed company's last stored time is unchanged, so the next run retries it, and an interrupted first load resumes the same way. The 5-day overlap is harmless because writes overwrite; it picks up volume that Yahoo revises more than a day later and repairs short outages. A hole older than that is repaired only with `--full`. The script does not use `runAndSaveAnalysis`, which runs before saving, because this workflow must read before it fetches.

### Verification

With a mocked Yahoo and a temporary database: first load, second run with `from` set 5 days back, `--full`, `--full` without `--company`, one failed fetch and one failed save (others saved, exit code 1), and an unknown `--company`. They are in [`runMarketDataUpdate.test.ts`](../../../backend/TheEmperor/Scripts/market/runMarketDataUpdate.test.ts) and passed on 2026-12-12.

Live check on 2026-12-12 (a Saturday), 44 companies: the first load stored 150,288 hourly and 20,670 daily candles in 45 seconds with no failure. A second run took 40 seconds and added no row. No duplicate, no daily candle dated today or on a weekend, and the sentiment results were unchanged. `--full` for one company added no row, and `--full` alone exited with code 1. A run on a trading day, with new and still-open candles, was not observed live.

### Known limitations

See [Adeptus Financiorum](../AdeptusFinanciorum/AdeptusFinanciorum.md#known-limitations).

## Global analysis rows script

npm script `run:global-analysis`. [`runGlobalAnalysisRowsRefresh.ts`](../../../backend/TheEmperor/Scripts/analysis/runGlobalAnalysisRowsRefresh.ts) reads the options, calls Librarium's [`refreshGlobalAnalysisRows`](../Librarium/Communication.md#global-analysis-rows), prints the number of rows written, and sets the exit code. Run it after the market data script and the sentiment scripts, so the table picks up their new data.

- Arguments: `--company <companyId>` (optional) and `--full` (optional). There is no return value.
- `npm run run:global-analysis` refreshes only the gap of every company in `COMPANIES`.
- `--company` limits it to one company. `--full` rebuilds the selected companies from scratch, for example after `run:market --full` or a sentiment backfill.
- It passes `CANDLE_OVERLAP_DAYS` (5), exported by `updateMarketData.ts`, so the two stay in step. An unknown `companyId` prints the allowed values and exits with code 1 before any work.
- Exit code 1 if initialization or the refresh throws, otherwise 0. Nothing is fetched from the network.
- A disposable database with stored candles and a sentiment result verified that the command wrote one global analysis row and exited successfully. Librarium tests cover the refresh behavior in [Communication](../Librarium/Communication.md#global-analysis-rows).

## News collection script

npm script `run:news`. [`runNewsCollection.ts`](../../../backend/TheEmperor/Scripts/news/runNewsCollection.ts) collects news with Auspex and stores them with Librarium. There is no return value.

- `--from` and `--to` (`YYYY-MM-DD`, both included) default to the last three UTC days, ending today.
- `--company <companyId>` or `--sector <sector>` (not both) limit the run. Without them every company is collected, one paid DeepSeek search each. With `--sector`, a company listed in a second sector uses that sector's prompt.
- Each company is saved as soon as it is collected, in one transaction holding its items, company links, and [call log](../Shared/GlobalType.md#call-log-types) row, so an interrupted run keeps the finished companies. There is no resume: a rerun calls every selected company again. It prints one line per company (new, duplicates, fetch statuses). If a save fails, it tries to log that company with `ok` false, and the other companies continue.
- Exit code 1 if any company failed or the options are wrong.

Run it with `npm run run:news -- --company nvidia`. Tested 2026-12-16 with [`runNewsCollection.test.ts`](../../../backend/TheEmperor/Scripts/news/runNewsCollection.test.ts) and one live NVIDIA run: 7 items received and stored, 5 with direct full text, 1 paywall, 1 without article text.

## Dependencies

- Calls Auspex (AUS-06) for sector sentiment research, and Librarium (LIB-02, LIB-03) for initialization and transactional writes.
- The global analysis rows script calls Librarium (LIB-02, LIB-03) and uses the Shared company list (SHR-02).
- The market data script calls Adeptus Financiorum (ADF-06) and Librarium (LIB-02, LIB-03), and uses the Shared company list (SHR-02) and `CANDLE_INTERVALS` (SHR-01).

## Verification

With mocked DeepSeek responses, verify that each command stores every successful company and window result for its sector, prints the result count, and exits successfully. Verify that a storage failure rolls back the batch and exits with code 1.

The hardware command saved and reported 40 results with mocked DeepSeek and a disposable SQLite database. The Nasdaq IT run saved 18 in the same database. The HTTP API retrieved both windows for NVIDIA, AMD, Broadcom, and Micron independently under each sector.

The defense command saved and reported 40 results with mocked DeepSeek and a disposable SQLite database. The HTTP API returned all 40 under the defense sector.

The automotive command passed an offline check with mocked DeepSeek responses and in-memory SQLite. It saved and reported 20 results on success and saved 19 when one company and window failed after a retry. The local API returned both windows for each company on success and handled a company and window filter. A simulated late write failure rolled back the full batch and set exit code 1.

On 2026-12-08, offline checks of both script entry points used mocked DeepSeek responses and in-memory SQLite. Each script stored 18 results when all calls succeeded and 17 after either an early malformed response or a final HTTP 400. When all calls returned HTTP 401, each script reported zero results and exited with code 0. A SQLite trigger that rejected a later insert rolled back the full batch and caused each script to exit with code 1.

After extracting the shared workflow, both command entry points passed offline checks using mocked DeepSeek responses and in-memory SQLite. The fixtures covered complete success, one failed request, all requests failing, and rollback and exit code 1 after a write failure. A runner error propagated without calling the saver. Strict TypeScript checking passed.

## Open decisions

- Whether any scripts will run on a schedule.

## Stored text cleanup script

npm script `clean:news-texts`. [`cleanStoredNewsTexts.ts`](../../../backend/TheEmperor/Scripts/news/cleanStoredNewsTexts.ts) applies Auspex `validateFullText` to every stored full text with Librarium. It prints one line per article (id, company, source, URL, length, decision) and the totals. There is no return value.

- By default it only lists and writes nothing.
- With `-- --apply`, one transaction sets rejected texts to `null` with `fetchStatus` `error` and `fetchError` `invalid text: <reason>`, and replaces texts whose banner was removed. Flagged texts are not changed. A second run changes nothing.

Back up the database before `--apply`. Tested 2026-12-16 with [`cleanStoredNewsTexts.test.ts`](../../../backend/TheEmperor/Scripts/news/cleanStoredNewsTexts.test.ts) on a temporary database, and run in list mode on the real database.
