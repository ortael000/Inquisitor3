# Scripts (The Emperor)

Status: Tested · Scope: market data, sector sentiment, global analysis, news collection, daily news sentiment, schedule, and Excel export scripts · Workbook ID: EMP-02 · Folder: `backend/TheEmperor/Scripts/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Manual scripts run sector sentiment research and store the successful results in Librarium. A [market data script](#market-data-script) updates the stored candles.

- A script that runs analysis chooses its companies with `selectCompanyFromSector` (Shared) and passes them to Auspex. The daily news sentiment script is the exception: it takes the pending company-days from Librarium.
- `runCompanySentimentBasic.ts` runs sentiment basic for the sector given by `--sector`, which must be in `SECTORS`, or for every sector with `--all`. It replaces the per-sector scripts.
- The scripts sit in six folders: `schedule/` (`runSchedule.ts` and its test), `sentiment/` (`runCompanySentimentBasic.ts`, `runAndSaveAnalysis.ts`), `market/` (`runMarketCandle.ts` and its test, `updateMarketData.ts`), `analysis/` (`runCompanyMarketSentimentDataRow.ts`), `data/` (`runLibrariumBackup.ts`, `exportSentimentCsv.ts`, `exportAllTables.ts`), and `news/` (`runCompanyNewsCollection.ts`, `cleanStoredNewsTexts.ts`, and their tests).
- The npm script `run:sentiment-basic` launches this command; `api` launches the local API. Both pass `--env-file=backend/.env.local`. Node 24 is pinned in `.nvmrc` and `engines`.
- `runLibrariumBackup.ts` (`npm run backup:librarium [folder]`) writes a dated copy `librarium-YYYY-MM-DD.sqlite` of the database through Librarium's `backupLibrarium`. The folder is the argument, else `BACKUP_DIR`, else `backups/` beside the database. It prints the file written and fails if that day's file exists.
- `runCompanyNewsCollection.ts` (`npm run run:news-collection`) is described in [News collection script](#news-collection-script).
- `cleanStoredNewsTexts.ts` (`npm run clean:news-item-text`) is described in [Stored text cleanup script](#stored-text-cleanup-script).
- `exportSentimentCsv.ts` (`npm run export:sentiment-basic-csv [file]`) writes every stored sentiment result as CSV, one column per `CompanySentimentBasicResult` field, to the file given or to standard output. It reads the database from the Config path and takes no filters.
- Each sentiment command calls [`runAndSaveAnalysis`](../../../backend/TheEmperor/Scripts/sentiment/runAndSaveAnalysis.ts) with its Auspex runner and Librarium save function.

## Inputs, outputs, and types

- One of two command-line options is required, and there is no return value: `--sector <sector>` runs one sector; `--all` runs every sector in `SECTORS` one after another, saving each when it finishes, and the first sector that throws stops the run. Neither, both, or an unknown sector prints the allowed values and exits with code 1 before any call. The script uses the configured `DEEPSEEK_API_KEY` and Librarium's default local database.
- The helper takes `run: AnalysisRunner<TResult>` and `save: (databasePath: string, results: readonly TResult[]) => void`, where `TResult` extends the [Shared `AnalysisResult` type](../Shared/GlobalType.md#analysis-result-types). The sentiment commands use `CompanySentimentBasicResult` for both functions.
- The helper returns `Promise<number>` with the number of results passed to storage after a successful save. This count includes identical results that Librarium already has.
- The command prints the number of results passed to storage after the save succeeds. It exits with code 1 if any call failed (the successful results are still saved), or if initialization, the runner itself, or storage throws, and with code 0 otherwise.

## Logic and behavior

The helper initializes the default local database before invoking the supplied runner, passes the returned results and database path to the supplied saver, and returns the result count. Initialization, runner, and save errors propagate to the command.

The command supplies a runner and `saveCompanySentimentBasicResult`. The runner chooses the sector's companies, calls `callCompanySentimentBasic` for each window (7 days by default) through `batchCompanyAnalysis`, logs each failure, and returns the successful results. Librarium owns the table and rolls back a failed batch write. A failed call is counted, and the command exits with code 1 after saving the others. If every research call fails, the script processes zero results and exits with code 1.

Run the Semiconductors & Hardware Technology sector from the repository root with the DeepSeek key in `backend/.env.local`.

```powershell
node --env-file=backend/.env.local backend/TheEmperor/Scripts/sentiment/runCompanySentimentBasic.ts --sector semiconductors-hardware
```

A fully successful hardware run processes 20 results, one 7-day window for each company.

Run the Military Weapons & Defense Manufacturing sector with the same configuration.

```powershell
node --env-file=backend/.env.local backend/TheEmperor/Scripts/sentiment/runCompanySentimentBasic.ts --sector defense-weapons-us-europe
```

With the same default window, a fully successful defense run processes 20 results for 13 U.S. and seven European companies.

## Market data script

npm script `run:market-candle`. [`runMarketCandle.ts`](../../../backend/TheEmperor/Scripts/market/runMarketCandle.ts) reads the options and sets the exit code; [`updateMarketData.ts`](../../../backend/TheEmperor/Scripts/market/updateMarketData.ts) runs the workflow as `updateMarketData({ databasePath: string, companies: readonly Company[], full: boolean }): Promise<number>` and returns the number of failures.

### Inputs, outputs, and types

The arguments are `--company <companyId>` (optional) and `--full` (optional, requires `--company`). There is no return value.

- `npm run run:market-candle` updates every company in `COMPANIES`.
- `npm run run:market-candle -- --company <companyId>` updates one.
- `npm run run:market-candle -- --company <companyId> --full` fetches the maximum history (727 days) of that company for both intervals, ignoring the stored last time, and overwrites what it receives, except a volume of 0, which keeps the stored one. It repairs old holes and price jumps left by a stock split. Rows older than 727 days, or that Yahoo no longer returns, stay as they are.

An unknown `companyId` prints the allowed values, and `--full` without `--company` prints an error. Both exit with code 1 before any call.

### Logic and behavior

1. Initialize Librarium on the database path from the Emperor config.
2. For each interval in `CANDLE_INTERVALS` (`1h`, then `1d`):
   1. Read `findMarketCandleLastTime(path, interval)`.
   2. Build one `CandleRequest` per selected company. `from` is its newest stored `startAt` minus the overlap of 5 days (one constant for both intervals; for `1d` counted from the date label). `from` is absent with `--full` or when the company has no data, so the same script does the first load and fills a newly added company.
   3. Call `batchMarketCandle(requests)`.
   4. Group `results` by `companyId` into temporary lists in memory and call `saveMarketCandle` once per company, so each company is its own all-or-nothing transaction. A database error is recorded as that company's failure and does not block the others.
   5. Print the number of candles saved and every failure, from fetching or saving, with its reason.

Exit code 1 if any company failed or if initialization or reading the last times throws, otherwise 0. A failed company's last stored time is unchanged, so the next run retries it, and an interrupted first load resumes the same way. The 5-day overlap is harmless because writes overwrite; it picks up volume that Yahoo revises more than a day later and repairs short outages. A hole older than that is repaired only with `--full`. The script does not use `runAndSaveAnalysis`, which runs before saving, because this workflow must read before it fetches.

### Verification

With a mocked Yahoo and a temporary database: first load, second run with `from` set 5 days back, `--full`, `--full` without `--company`, one failed fetch and one failed save (others saved, exit code 1), and an unknown `--company`. They are in [`runMarketCandle.test.ts`](../../../backend/TheEmperor/Scripts/market/tests/runMarketCandle.test.ts).

### Known limitations

See [Adeptus Financiorum](../AdeptusFinanciorum/AdeptusFinanciorum.md#known-limitations).

## Company market sentiment data rows script

npm script `run:market-sentiment-data`. [`runCompanyMarketSentimentDataRow.ts`](../../../backend/TheEmperor/Scripts/analysis/runCompanyMarketSentimentDataRow.ts) reads the options, calls Librarium's [`refreshCompanyMarketSentimentDataRows`](../Librarium/Communication.md#company-market-sentiment-data-rows), prints the number of rows written, and sets the exit code. Run it after the market data script and the sentiment scripts, so the table picks up their new data.

- Arguments: `--company <companyId>` (optional) and `--full` (optional). There is no return value.
- `npm run run:market-sentiment-data` refreshes only the gap of every company in `COMPANIES`.
- `--company` limits it to one company. `--full` rebuilds the selected companies from scratch, for example after `run:market-candle --full` or a sentiment backfill.
- It passes `CANDLE_OVERLAP_DAYS` (5), exported by `updateMarketData.ts`, so the two stay in step. An unknown `companyId` prints the allowed values and exits with code 1 before any work.
- Exit code 1 if initialization or the refresh throws, otherwise 0. Nothing is fetched from the network.
- A disposable database with stored candles and a sentiment result verified that the command wrote one company market sentiment data row and exited successfully. Librarium tests cover the refresh behavior in [Communication](../Librarium/Communication.md#company-market-sentiment-data-rows).

## News collection script

npm script `run:news-collection`. [`runCompanyNewsCollection.ts`](../../../backend/TheEmperor/Scripts/news/runCompanyNewsCollection.ts) collects news with Auspex and stores them with Librarium. There is no return value.

- `--from` and `--to` (`YYYY-MM-DD`, both included) default to the last three UTC days, ending today.
- `--company <companyId>` or `--sector <sector>` (not both) limit the run. Without them every company is collected, one paid DeepSeek search each. With `--sector`, a company listed in a second sector uses that sector's prompt. An unknown sector lists the valid names.
- Each company is saved as soon as it is collected, in one transaction holding its items, company links, and [call log](../Shared/GlobalType.md#call-log-types) row, so an interrupted run keeps the finished companies. There is no resume: a rerun calls every selected company again. It prints one line per company (new, duplicates, fetch statuses). If a save fails, it tries to log that company with `ok` false, and the other companies continue.
- Exit code 1 if any company failed or the options are wrong.

Run it with `npm run run:news-collection -- --company nvidia`. Tests: [`runCompanyNewsCollection.test.ts`](../../../backend/TheEmperor/Scripts/news/tests/runCompanyNewsCollection.test.ts).

## Daily news sentiment script

npm script `run:sentiment-news`. [`runCompanySentimentNews.ts`](../../../backend/TheEmperor/Scripts/sentiment/runCompanySentimentNews.ts) rates the stored news of each pending company-day. There is no return value.

- Today's UTC day is rated by default, so a day can be rated several times: each time its articles change (a new collection time or count) a new row is added. Optional `--excludeToday` rates only days before today.
- Optional `--maxCompanyDays <n>` (positive whole number, default unlimited) caps how many company-days are rated in one run, to limit paid calls.
- It takes today's UTC date and asks Librarium for the [pending company-days](../Librarium/Communication.md#daily-news-sentiment) (days up to and including today, or only before today with `--excludeToday`). A company missing from `COMPANIES` is logged and skipped. Each remaining one becomes a `CompanySentimentNewsInput` with its `Company`.
- It works in chunks of `SAVE_CHUNK_SIZE` (50): Auspex rates a chunk ([batch](../Auspex/GlobalFunctions.md#run-a-company-batch)), then Librarium saves it, before the next chunk starts, so an interrupted run keeps the finished chunks. A rerun rates again only what is still pending: a day whose articles are unchanged since its last rating is skipped.
- It logs the pending and selected counts and the saved and failed counts. Exit code 1 if any company-day failed or the option is wrong.

Each rating is placed on the candles by the publication time of its articles (`latestPublishedAt`), so after rating historical days rebuild the candle rows with the `--full` rows run (see the market sentiment data script). Run it with `npm run run:sentiment-news -- --maxCompanyDays 10`. Tests: [`runCompanySentimentNews.test.ts`](../../../backend/TheEmperor/Scripts/sentiment/tests/runCompanySentimentNews.test.ts), with a fake DeepSeek and a temporary database.

## Schedule script

npm script `run:schedule`. [`runSchedule.ts`](../../../backend/TheEmperor/Scripts/schedule/runSchedule.ts) runs the steps of one of the two daily runs. Cron starts it, and it calls no other module: each step is an `npm run` of another script in this folder. It is also importable (`runSchedule(name, { runStep, now })`), which is how the tests replace the steps and the clock.

- Argument: `--name morning` or `--name midday`, required. Anything else prints the allowed values and exits with code 1 before any step.
- Morning steps: `run:market-candle`, `run:sentiment-basic -- --all`, `run:news-collection`, `run:sentiment-news`, `run:market-sentiment-data`. Midday steps: the same without `run:sentiment-basic`. Basic sentiment therefore runs once a day, and the market sentiment data step always comes last.
- The steps run one after another in a fixed order. A step that fails, or cannot start, does not stop the next ones. The runner does not retry: a news step resumes the next time it runs, because the news collection looks back over the last three days and the news sentiment step rates what is still pending.
- A morning run that starts before 06:00 UTC gives each step a time limit that ends at 06:00 UTC, the start of DeepSeek's peak hours. A step still running then is stopped (with the programs it started; a step that ignores the stop signal is killed 10 seconds later) and counts as failed, and the steps after it are skipped. A morning run that starts later, and every midday run, has no limit.
- Output: the output of each step, then `[schedule <name>] <step>: ok|failed|skipped (<seconds> s)` after each, and `Schedule <name>: <n> ok, <n> failed, <n> skipped.` at the end. Exit code 1 if any step is not `ok`, otherwise 0.
- Overlap: the runner has no lock. Two runs are kept apart by `flock` in the cron line (see [Deployment](../Deployment.md#scheduling-deepseek-runs)).
- On Windows only the first program of a step is stopped at the limit, not the programs it started. The schedule runs on a Linux server, where the whole process group is stopped.

Tests: [`runSchedule.test.ts`](../../../backend/TheEmperor/Scripts/schedule/tests/runSchedule.test.ts), with fake steps and a fake clock: step order, a failed step, the 06:00 UTC limit, and no limit for midday. Three tests start real short programs: for the exit code, for stopping a program at its time limit, and for stopping a program that the step started (not on Windows). No paid call is made. A run on the server has not been done yet.

## Excel export script

`npm run export:table-excel` runs `backend/TheEmperor/Scripts/data/exportAllTables.ts`. There are no command-line arguments or return value. The command reads the SQLite file from Emperor Config and saves `Inquisitor_Data_YYYY-MM-DD.xlsx` in the user's Downloads folder, using the UTC date and a numbered suffix if the filename already exists.

- The export is a read-only SQLite transaction, with every non-internal table discovered from the schema. This administrative export reads raw stored rows so that all database columns and tables are represented, including new tables.
- Each table has its own worksheet, named after the table without its `_table` suffix (Excel limits names to 31 characters), with original column headers, frozen headers, and filters. SQLite nulls become blank cells. Long text is split into adjacent continuation columns at Excel's cell length limit, preserving complete text. Integers longer than 15 digits are exported as text to preserve precision. Binary values are represented in base64.
- The command creates temporary workbook XML files, packages them with the system `tar` utility in ZIP format, then copies the completed workbook to Downloads without overwriting an existing file. Temporary files are cleaned up. A failed export prints its error and exits with code 1. Tables exceeding Excel's row or column limits fail explicitly.
- Verification: the npm command exported the current database on 2026-12-19. Inspection of the saved workbook archive confirmed all seven worksheets contained their expected row counts (491,972 total). Typecheck and all 153 project tests passed.

## Dependencies

- Calls Auspex (AUS-06) for sector sentiment research, and Librarium (LIB-02, LIB-03) for initialization and transactional writes.
- The schedule script starts the other scripts of this folder through `npm run`. It imports nothing from other modules.
- The company market sentiment data rows script calls Librarium (LIB-02, LIB-03) and uses the Shared company list (SHR-02).
- The market data script calls Adeptus Financiorum (ADF-06) and Librarium (LIB-02, LIB-03), and uses the Shared company list (SHR-02) and `CANDLE_INTERVALS` (SHR-01).

## Verification

With mocked DeepSeek responses, verify that each command stores every successful company and window result for its sector, prints the result count, and exits successfully. Verify that a storage failure rolls back the batch and exits with code 1. Also cover one failed request (exit code 1), all requests failing (zero results, exit code 1), and a runner error that propagates without calling the saver.

## Open decisions

- None for the schedule script. The server, the cron lines and the failure signal are open in [Deployment](../Deployment.md#open-decisions).

## Stored text cleanup script

npm script `clean:news-item-text`. [`cleanStoredNewsTexts.ts`](../../../backend/TheEmperor/Scripts/news/cleanStoredNewsTexts.ts) applies Auspex `validateFullText` to every stored full text with Librarium. It prints one line per article (id, company, source, URL, length, decision) and the totals. There is no return value.

- By default it only lists and writes nothing.
- With `-- --apply`, one transaction sets rejected texts to `null` with `fetchStatus` `error` and `fetchError` `invalid text: <reason>`, and replaces texts whose banner was removed. Flagged texts are not changed. A second run changes nothing.

Back up the database before `--apply`. Tests: [`cleanStoredNewsTexts.test.ts`](../../../backend/TheEmperor/Scripts/news/tests/cleanStoredNewsTexts.test.ts), on a temporary database.
