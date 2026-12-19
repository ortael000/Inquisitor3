// Creates and versions the Librarium SQLite schema.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SENTIMENTS } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import { SENTIMENT_SCORES } from "../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import { CANDLE_INTERVALS } from "../../Shared/types/domain/CandleTypes.ts";
import { NEWS_ITEM_FETCH_STATUSES, NEWS_ITEM_PUBLISHED_PRECISIONS } from "../../Shared/types/news/NewsTypes.ts";
import { CALL_TYPES } from "../../Shared/ValueList/CallTypes.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";
import { SOURCE_TYPES } from "../../Shared/ValueList/SourceTypes.ts";

// The shared lists hold fixed lowercase words, so quoting them directly is safe.
const quoteList = (values: readonly string[]): string => values.map(value => `'${value}'`).join(", ");
const allowedSentiments = quoteList(SENTIMENTS);

// One row per company, interval, and start time. WITHOUT ROWID stores the rows in primary key order.
const createCandleTable = `
  CREATE TABLE "market_candle_table" (
    companyId TEXT NOT NULL,
    interval TEXT NOT NULL CHECK (interval IN (${quoteList(CANDLE_INTERVALS)})),
    startAt TEXT NOT NULL,
    open REAL NOT NULL CHECK (open > 0),
    high REAL NOT NULL CHECK (high > 0),
    low REAL NOT NULL CHECK (low > 0),
    close REAL NOT NULL CHECK (close > 0),
    volume INTEGER NOT NULL CHECK (volume >= 0),
    CHECK (high >= low),
    PRIMARY KEY (companyId, interval, startAt)
  ) STRICT, WITHOUT ROWID;
`;

// One row per company and 1h candle. The scores and sectors are quoted from the shared lists. A NULL passes a CHECK.
const allowedScores = Object.values(SENTIMENT_SCORES).join(", ");
const createCompanyMarketSentimentDataTable = `
  CREATE TABLE company_market_sentiment_data_table (
    companyId TEXT NOT NULL,
    interval TEXT NOT NULL CHECK (interval = '1h'),
    startAt TEXT NOT NULL,
    open REAL NOT NULL CHECK (open > 0),
    high REAL NOT NULL CHECK (high > 0),
    low REAL NOT NULL CHECK (low > 0),
    close REAL NOT NULL CHECK (close > 0),
    volume INTEGER NOT NULL CHECK (volume >= 0),
    volumeDaily INTEGER CHECK (volumeDaily >= 0),
    sentimentBasic7d INTEGER CHECK (sentimentBasic7d IN (${allowedScores})),
    sentimentNews1d INTEGER CHECK (sentimentNews1d IN (${allowedScores})),
    sector TEXT NOT NULL CHECK (sector IN (${quoteList(SECTORS)})),
    CHECK (high >= low),
    PRIMARY KEY (companyId, interval, startAt)
  ) STRICT, WITHOUT ROWID;
`;

// The quoted names keep the stored schema text identical to that of the existing version 14 files.
const createNewsTables = `
  CREATE TABLE "news_item_table" (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    url TEXT NOT NULL,
    normalizedUrl TEXT NOT NULL UNIQUE,
    publishedAt TEXT NOT NULL,
    source TEXT NOT NULL CHECK (length(trim(source)) > 0),
    sourceType TEXT NOT NULL CHECK (sourceType IN (${quoteList(SOURCE_TYPES)})),
    summaryEn TEXT NOT NULL CHECK (length(trim(summaryEn)) > 0),
    language TEXT NOT NULL,
    sector TEXT NOT NULL CHECK (sector IN (${quoteList(SECTORS)})),
    queriedCompanyId TEXT,
    fullText TEXT,
    fetchStatus TEXT NOT NULL CHECK (fetchStatus IN (${quoteList(NEWS_ITEM_FETCH_STATUSES)})),
    fetchError TEXT,
    collectedAt TEXT NOT NULL,
    publishedPrecision TEXT NOT NULL DEFAULT 'day' CHECK (publishedPrecision IN (${quoteList(NEWS_ITEM_PUBLISHED_PRECISIONS)}))
  ) STRICT;
  CREATE TABLE "news_item_company_table" (
    newsId INTEGER NOT NULL REFERENCES "news_item_table" (id),
    companyId TEXT NOT NULL,
    PRIMARY KEY (newsId, companyId)
  ) STRICT, WITHOUT ROWID;
`;

const createCallLogTable = `
  CREATE TABLE call_log_table (
    id INTEGER PRIMARY KEY,
    runAt TEXT NOT NULL,
    callType TEXT NOT NULL CHECK (callType IN (${quoteList(CALL_TYPES)})),
    companyId TEXT,
    sector TEXT CHECK (sector IN (${quoteList(SECTORS)})),
    ok INTEGER NOT NULL CHECK (ok IN (0, 1)),
    errorMessage TEXT,
    details TEXT NOT NULL CHECK (json_valid(details) AND json_type(details) = 'object'),
    CHECK (companyId IS NOT NULL OR sector IS NOT NULL)
  ) STRICT;
  CREATE INDEX call_log_table_callType_runAt ON call_log_table (callType, runAt);
`;

const createSentimentBasicTable = `
  CREATE TABLE company_sentiment_basic_result_table (
    companyId TEXT NOT NULL,
    sector TEXT NOT NULL,
    analysisType TEXT NOT NULL CHECK (analysisType = 'company-sentiment-basic'),
    promptId TEXT NOT NULL CHECK (length(trim(promptId)) > 0),
    provider TEXT NOT NULL,
    model TEXT NOT NULL CHECK (length(trim(model)) > 0),
    runAt TEXT NOT NULL,
    windowDays INTEGER NOT NULL CHECK (windowDays > 0),
    sentiment TEXT NOT NULL CHECK (sentiment IN (${allowedSentiments})),
    sourceCount INTEGER NOT NULL CHECK (sourceCount >= 0),
    rationale TEXT NOT NULL CHECK (length(trim(rationale)) > 0),
    PRIMARY KEY (companyId, sector, analysisType, provider, runAt, windowDays)
  ) STRICT;
  CREATE INDEX company_sentiment_basic_result_runAt ON company_sentiment_basic_result_table (runAt);
`;

// A day can be rated again when its articles change: the key holds their latest collection time and their count.
const createSentimentNewsTable = `
  CREATE TABLE "company_sentiment_news_result_table" (
    companyId TEXT NOT NULL,
    sector TEXT NOT NULL CHECK (sector IN (${quoteList(SECTORS)})),
    day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    sentiment TEXT NOT NULL CHECK (sentiment IN (${allowedSentiments})),
    rationale TEXT NOT NULL CHECK (length(trim(rationale)) > 0),
    latestCollectedAt TEXT NOT NULL,
    articleCount INTEGER NOT NULL CHECK (articleCount > 0),
    provider TEXT NOT NULL,
    model TEXT NOT NULL CHECK (length(trim(model)) > 0),
    runAt TEXT NOT NULL,
    CHECK (latestCollectedAt <= runAt),
    PRIMARY KEY (companyId, day, latestCollectedAt, articleCount)
  ) STRICT, WITHOUT ROWID;
`;

const createTables = [
  createCandleTable, createCompanyMarketSentimentDataTable, createNewsTables, createCallLogTable,
  createSentimentBasicTable, createSentimentNewsTable,
];

// The tables above are version 14. Step 0 upgrades 14 to 15, step 1 upgrades 15 to 16, and so on.
const baseVersion = 14;
const migrationSteps: readonly string[] = [];

// Returns the file's version, or throws when this code cannot open the file.
function readSupportedVersion(database: DatabaseSync, currentVersion: number): number {
  const version = Number(database.prepare("PRAGMA user_version").get()?.user_version);
  const isEmptyFile = version === 0 && !database.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table'").get();
  if (!isEmptyFile && !(version >= baseVersion && version <= currentVersion)) {
    throw new Error(`Unsupported Librarium schema version: ${version}`);
  }
  return version;
}

export function initializeLibrarium(databasePath: string, steps: readonly string[] = migrationSteps): void {
  const currentVersion = baseVersion + steps.length;
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  try {
    // Wait up to 5 seconds when another connection holds the file.
    database.exec("PRAGMA busy_timeout = 5000");
    // Checked before WAL too, so that a refused file is left untouched.
    readSupportedVersion(database, currentVersion);
    // WAL lets readers and the writer work at once; it persists in the file and cannot be set inside a transaction.
    database.exec("PRAGMA journal_mode = WAL");
    database.exec("BEGIN IMMEDIATE");
    // Read again under the write lock: another process may have changed the file.
    let version = readSupportedVersion(database, currentVersion);
    if (version === 0) {
      for (const createTable of createTables) database.exec(createTable);
      version = baseVersion;
      database.exec(`PRAGMA user_version = ${version}`);
    }
    for (const step of steps.slice(version - baseVersion)) database.exec(step);
    database.exec(`PRAGMA user_version = ${currentVersion}`);
    database.exec("COMMIT");
  } finally {
    database.close();
  }
}
