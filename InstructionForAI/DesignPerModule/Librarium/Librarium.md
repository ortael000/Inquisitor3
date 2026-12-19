# Librarium

Status: Tested · Language: TypeScript · Database: SQLite · Root folder: `backend/Librarium/`

## Purpose

Stores the results of Auspex and Adeptus Financiorum and makes them available for retrieval. Only The Emperor calls it.

The local database stores sentiment results, market candles, company market sentiment data rows, news items with their company links, a log of external calls, and the daily news sentiment (schema version 14). `company_market_sentiment_data_table` holds one row per 1h candle with its daily volume, sentiment scores, and sector.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| The Database | [Database.md](Database.md) | `Database/` | The SQLite database file. Not committed to Git. | LIB-01 |
| TableBuilder | [TableBuilder.md](TableBuilder.md) | `DatabaseInit/` | Creates the SQLite database and initializes tables that follow the types in GlobalType. | LIB-02 |
| Communication | [Communication.md](Communication.md) | `Communication/` | Groups reads and writes in one file per table. | LIB-03 |

## Rules

- A table's columns match the GlobalType type it stores. When a type changes, its table changes with it.
- Communication functions accept and return GlobalType types, never raw database rows.
- Librarium functions shared across table files or components can live in `Helpers/`. Keep a helper used by only one table file with that table's functions.

## Dependencies

- Uses: GlobalType from Shared, including the `SENTIMENTS`, `CANDLE_INTERVALS`, `NEWS_ITEM_FETCH_STATUSES`, and `NEWS_ITEM_PUBLISHED_PRECISIONS` lists, and the `SECTORS`, `CALL_TYPES`, and `SOURCE_TYPES` lists from Value List. The lists are read at runtime to check values.
- External: SQLite through Node's built-in `node:sqlite`. The project requires Node.js 24 or later, as stated in the root README. The sentiment storage workflow was first verified on Node 22.17.1, before the latest changes.

## Open decisions

1. Decide where backups are copied off the machine and how long they are kept, with deployment. Backups themselves exist: `backupLibrarium` in Communication and the `npm run backup:librarium` command.
