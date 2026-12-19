# Inquisitor

## Objective

Inquisitor helps you research companies by gathering AI-generated assessments of company sentiment and market data such as stock prices. It stores both so you can retrieve them for later review and analysis.

## Modules

Modules are independent of one another. Only The Emperor calls other modules. The one exception is Imperial Light, which calls only the MainApp API over HTTP. Every module may import Shared, the library of shared types, lists, and pure helper functions. Each module's detailed design, with one document per component, is in its own folder under [InstructionForAI/DesignPerModule](InstructionForAI/DesignPerModule/), and [InquisitorPlan.xlsx](InquisitorPlan.xlsx) tracks the plan. Code lives in two folders. [backend](backend/) holds The Emperor, Auspex, Librarium, Adeptus Financiorum, Shared, and the local `backend/.env.local` configuration. [frontend/ImperialLight](frontend/ImperialLight/README.md) holds Imperial Light, which imports only type names from `backend/Shared` and gets all its data through the MainApp API. Librarium's local SQLite data path is under [backend/Librarium](backend/Librarium/).

| Module | What it does | Internal dependencies | External dependencies | Where it’s used |
|---|---|---|---|---|
| **[The Emperor](InstructionForAI/DesignPerModule/TheEmperor/TheEmperor.md) (`emperor`)** | Houses the main app and its scripts. Starts workflows, passes their results to Librarium, and retrieves stored data when needed. | Auspex for sentiment research, Adeptus Financiorum for market data, Librarium for storage, and Shared for the types and the company list. | None identified. | The entry point for running Inquisitor. Serves the data to Imperial Light. |
| **[Shared](InstructionForAI/DesignPerModule/Shared/Shared.md)** | Holds the global types, sentiment ratings, company and sector lists, and default sentiment windows. | None. | None. | Imported by every module. |
| **[Auspex](InstructionForAI/DesignPerModule/Auspex/Auspex.md)** | Runs sentiment research for a sector and returns structured company results for each search window. Collects company news and their full text. | Global types, companies, sectors, and default windows from Shared. | DeepSeek API with its web search and Fetch tools, `@mozilla/readability`, and `linkedom`. Other providers may be added later. | Runs one call per company for The Emperor, which chooses the companies. |
| **[Librarium](InstructionForAI/DesignPerModule/Librarium/Librarium.md)** | Stores sentiment assessments, news, and market data in SQLite and makes them available for retrieval. Its tables follow the global types. | Global types from Shared. | SQLite. | Called by The Emperor to save results from Auspex and Adeptus Financiorum or retrieve earlier results. |
| **[Imperial Light](InstructionForAI/DesignPerModule/ImperialLight/ImperialLight.md)** | Web front end that displays the collected data with filters, graphs, and tables. | Gets all its data, including every list, through the MainApp local API in The Emperor. Global types from Shared, as type-only imports. | React, Vite, Mantine, TanStack Query, and Lightweight Charts, installed in `frontend/ImperialLight`. | Used to review and analyze the stored data. |
| **[Adeptus Financiorum](InstructionForAI/DesignPerModule/AdeptusFinanciorum/AdeptusFinanciorum.md)** | Collects hourly and daily stock candles. | Global types from Shared. Receives the companies as input. | Yahoo Finance through `yahoo-finance2`. No API key. | Called by The Emperor during market data collection. |

## Setup and checks

Use Node.js 24 or later (pinned in `.nvmrc` and `engines`). Node 24 strips TypeScript types by default, so Inquisitor runs `.ts` files directly without a build step. The built-in `node:sqlite` module is still evolving, which is why the version is pinned.

On Windows, install Node 24 LTS with the Windows Installer (`.msi`), then open a fresh PowerShell window and confirm the upgrade with `node --version`. [Official Node.js downloads](https://nodejs.org/en/download/)

From the repository root:

- `npm install` installs `yahoo-finance2`, `@mozilla/readability` and `linkedom` (article text extraction), and the development tools (TypeScript and the Node type definitions).
- `npm run typecheck` checks all TypeScript files in strict mode, as configured in [tsconfig.json](tsconfig.json).
- `npm test` runs every `*.test.ts` file with Node's built-in test runner.
- The front end has its own `package.json`. From `frontend/ImperialLight`, `npm install` installs it, `npm run dev` starts it, and `npm run build` makes the static files. See its [README](frontend/ImperialLight/README.md).

Relative imports include the `.ts` extension, which Node requires to run TypeScript directly.

## Configuration

Optional environment variables, set in `backend/.env.local` or the server environment. Defaults keep the local dev behavior.

| Variable | Default | Purpose |
|---|---|---|
| `DATA_DIR` | `backend/Librarium/Database` | Folder holding `librarium.sqlite`. On a server, use a path outside the code, such as `/var/lib/inquisitor`. |
| `HOST` | `127.0.0.1` | Address the API binds to. |
| `PORT` | `3000` | API port. |
| `DEEPSEEK_MODEL` | `deepseek-flash` | DeepSeek model name. |
| `DEEPSEEK_TIMEOUT_MS` | `120000` | Timeout of each DeepSeek request. |
| `DEEPSEEK_GROUP_SIZE` | `5` | Companies analysed in parallel. |
| `BACKUP_DIR` | `backups` beside the database | Folder for the dated backups written by `npm run backup`. |

## Run sentiment research

From the repository root, with `DEEPSEEK_API_KEY` set in `backend/.env.local`:

```powershell
npm run sentiment:sector:ai
npm run sentiment:sector:it
npm run sentiment:sector:automotive
npm run sentiment:sector:semiconductors
npm run sentiment:sector:defense
```

To run all five sectors one after another, use `npm run sentiment:all`. It makes 68 paid DeepSeek calls (68 sector memberships, one 7-day window each; NVIDIA, AMD, Broadcom, and Micron belong to two sectors). Each sector is saved when it finishes, and the chain stops at the first sector that fails, so the sectors before it stay saved.

Each sector script runs `backend/TheEmperor/Scripts/sentiment/runCompanySentimentBasic.ts --sector <sector>`; to run a sector that has no script, add one or call the runner directly with `node --env-file=backend/.env.local backend/TheEmperor/Scripts/sentiment/runCompanySentimentBasic.ts --sector <sector>`. Each script passes `--env-file=backend/.env.local` to Node to load the DeepSeek key. Each command logs individual research failures, saves the successful results to `librarium.sqlite` in `DATA_DIR` (default `backend/Librarium/Database`), and prints how many results it processed. If every research call fails, the command can exit successfully with zero results. A database initialization or write error exits with code 1.

## Collect news

`npm run run:news` collects the last three days of news for every company and stores each company as soon as it is done, with their full text when readable, in `librarium.sqlite`. It makes one paid DeepSeek search per company, plus a DeepSeek fetch for pages that cannot be read directly. `npm run run:news -- --company <companyId>` or `-- --sector <sector>` limits it, and `--from` and `--to` set the dates (UTC days). Publication times are stored in UTC; an article with only a date is placed at 12:00 UTC and marked with day precision. When a page read directly declares its own publication date, that date is used. Pages on the local machine or a private network are never requested. See the [script design](InstructionForAI/DesignPerModule/TheEmperor/Scripts.md#news-collection-script).

`npm run run:daily-news` rates the stored news of each company and UTC day (today included) not yet rated for its current articles (a new article collected later, or a different article count, gives a new row), with DeepSeek and no web search (at most 30 articles per day, saved 50 company-days at a time). A day can be rated several times, each time its articles change; `--excludeToday` skips the current day. `npm run run:daily-news -- --maxCompanyDays <n>` limits how many company-days are rated, and so the paid calls. Its sector prompts are in `backend/Auspex/Prompts/DailyNewsSentiment/`; the shared instructions are in code. See the [script design](InstructionForAI/DesignPerModule/TheEmperor/Scripts.md#daily-news-sentiment-script).

`npm run clean:news-texts` checks the stored article texts with fixed rules and lists those it would reject or clean. It writes only with `-- --apply`; back up the database first.

## Update market data

`npm run run:market` updates the hourly and daily candles of every company from Yahoo Finance (no key needed; about a minute). `npm run run:market -- --company <companyId>` updates one, and adding `--full` reloads that company's history (727 days). Candles are stored in the `market_candle_table` table of `librarium.sqlite`. See the [script design](InstructionForAI/DesignPerModule/TheEmperor/Scripts.md#market-data-script).

## Build the company market sentiment data rows

Sentiment research uses one 7-day window by default (run it daily). Results stored earlier with 1-, 3-, and 14-day windows stay readable through the `windowDays` filter of the API, but no 7-day history exists before the first 7-day run. After updating market data or running sentiment, `npm run run:global-analysis` fills the `company_market_sentiment_data_table` table: one row per 1h candle with its daily volume, the 7-day and daily news sentiment scores (-2 to 2, the latest run known at the candle's end, empty when none exists yet), and the sector. It recomputes only the recent gap. `npm run run:global-analysis -- --company <companyId>` limits it to one company, and `--full` rebuilds from scratch, for example after `run:market --full` or a sentiment backfill. See the [script design](InstructionForAI/DesignPerModule/TheEmperor/Scripts.md#company-market-sentiment-data-rows-script).

To try a longer 7-day history, point `DATA_DIR` to a copy of the database (such as `backend/Librarium/Database-test`) in which 14-day results were copied as 7-day results under the provider `test-14j-en-7j`. That data is artificial; to undo, delete the copy's folder.

Read the merged rows through `GET /api/company-market-sentiment-data-rows`. It accepts `companyId`, `sector`, `from`, `to`, `latest`, and `limit`. The time bounds filter the candle start. Use both UTC bounds or request `latest=true` to get the newest candle per company. See the [API contract](InstructionForAI/DesignPerModule/TheEmperor/MainApp.md#inputs-outputs-and-types).

## Query stored sentiment

From the repository root, start the local API. It initializes the database at startup, so a fresh install returns empty results until a sentiment script has run.

```powershell
npm run api
```

In another PowerShell window, request results by sector and analysis run time.

```powershell
Invoke-RestMethod 'http://127.0.0.1:3000/api/sentiment-results?sector=nasdaq-ai&from=2026-12-01T00:00:00.000Z&to=2026-12-11T00:00:00.000Z'
Invoke-RestMethod 'http://127.0.0.1:3000/api/sentiment-results?sector=automotive-us-europe&latest=true'
Invoke-RestMethod 'http://127.0.0.1:3000/api/sentiment-results?sector=semiconductors-hardware&latest=true'
Invoke-RestMethod 'http://127.0.0.1:3000/api/sentiment-results?sector=defense-weapons-us-europe&latest=true'
```

Both UTC bounds are required, unless `latest=true` returns the newest row per company and window, and filter the analysis run time. The start is inclusive and the end is exclusive. Omit the sector parameter to query across sectors. A valid request with no matches returns an empty JSON array. Other routes are `/api/health`, `/api/companies`, and `/api/sectors`. Results are capped at 1000 rows unless `limit` is set. See the [API contract and verification](InstructionForAI/DesignPerModule/TheEmperor/MainApp.md) for all filters and status codes.

To export every stored result as CSV for pandas or a spreadsheet, run `npm run export:csv -- results.csv`. Omit the file name to print to the terminal.

To download all current Librarium tables as an Excel workbook, run `npm run export:excel` from the repository root. It saves `Inquisitor_Data_YYYY-MM-DD.xlsx` in your Downloads folder, with one worksheet per table. Repeated exports on the same UTC date receive a numbered suffix. The command uses the system `tar` utility (Windows includes it). See the [Excel export design](InstructionForAI/DesignPerModule/TheEmperor/Scripts.md#excel-export-script).

## Back up the database

`npm run backup` writes a consistent dated copy, `librarium-YYYY-MM-DD.sqlite` (UTC date), into `backups/` beside the database. Set `BACKUP_DIR` or pass a folder (`npm run backup -- <folder>`) to use another one. It fails if that day's file already exists. Copy the folder off the machine, since the backup is the recovery copy.

## Tools

- Open the [project map with item details](ProjectMapDetailsV2.html) in Edge or Chrome and choose `InquisitorPlan.xlsx`. The map shows modules, components, dependencies, and counts by item status. Click a component to see its grouped items. [Project map guide](Tools/ProjectMap/README.md)
