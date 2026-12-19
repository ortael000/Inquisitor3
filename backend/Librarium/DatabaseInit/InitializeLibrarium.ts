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
  CREATE TABLE market_candles (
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

// Version 9 added the precision of the publication time. The default describes the rows that had only a date.
const publishedPrecisionColumn =
  `publishedPrecision TEXT NOT NULL DEFAULT 'day' CHECK (publishedPrecision IN (${quoteList(NEWS_ITEM_PUBLISHED_PRECISIONS)}))`;

// Version 8 adds the news items, their company links, and the log of external calls.
const createNewsTables = `
  CREATE TABLE news_items (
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
    ${publishedPrecisionColumn}
  ) STRICT;
  CREATE TABLE news_item_companies (
    newsId INTEGER NOT NULL REFERENCES news_items (id),
    companyId TEXT NOT NULL,
    PRIMARY KEY (newsId, companyId)
  ) STRICT, WITHOUT ROWID;
  CREATE TABLE call_log (
    id INTEGER PRIMARY KEY,
    runAt TEXT NOT NULL,
    callType TEXT NOT NULL CHECK (callType IN ('sentiment', 'news')),
    companyId TEXT,
    sector TEXT CHECK (sector IN (${quoteList(SECTORS)})),
    ok INTEGER NOT NULL CHECK (ok IN (0, 1)),
    errorMessage TEXT,
    details TEXT NOT NULL CHECK (json_valid(details) AND json_type(details) = 'object'),
    CHECK (companyId IS NOT NULL OR sector IS NOT NULL)
  ) STRICT;
  CREATE INDEX call_log_callType_runAt ON call_log (callType, runAt);
`;

// Version 10 added the daily news sentiment, made from the stored news. Version 11 identifies a rating by the latest
// collection time of the articles read and their count, so a day can be rated again when its articles change.
const createDailyNewsSentimentTable = `
  CREATE TABLE daily_news_sentiment (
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

// Version 14 gives every table its final name and stores the sentiment and call kinds under their full names.
// The two tables whose CHECK changes are rebuilt. Their rows are copied, and an unmapped value fails the NOT NULL rule.
const migrateToVersion14 = `
  ALTER TABLE daily_news_sentiment RENAME TO company_sentiment_news_result_table;
  ALTER TABLE news_items RENAME TO news_item_table;
  ALTER TABLE news_item_companies RENAME TO news_item_company_table;
  ALTER TABLE market_candles RENAME TO market_candle_table;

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
  INSERT INTO company_sentiment_basic_result_table
    (companyId, sector, analysisType, promptId, provider, model, runAt, windowDays, sentiment, sourceCount, rationale)
    SELECT companyId, sector, CASE analysisType WHEN 'sentiment' THEN 'company-sentiment-basic' END,
      promptId, provider, model, runAt, windowDays, sentiment, sourceCount, rationale
    FROM sentiment_results;
  DROP TABLE sentiment_results;
  CREATE INDEX company_sentiment_basic_result_runAt ON company_sentiment_basic_result_table (runAt);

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
  INSERT INTO call_log_table (id, runAt, callType, companyId, sector, ok, errorMessage, details)
    SELECT id, runAt, CASE callType WHEN 'sentiment' THEN 'company-sentiment-basic' WHEN 'news' THEN 'company-news-collection' END,
      companyId, sector, ok, errorMessage, details
    FROM call_log;
  DROP TABLE call_log;
  CREATE INDEX call_log_table_callType_runAt ON call_log_table (callType, runAt);
`;

const supportedVersions: readonly unknown[] = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const currentVersion = 14;

export function initializeLibrarium(databasePath: string): void {
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  try {
    // Wait up to 5 seconds when another connection holds the file.
    database.exec("PRAGMA busy_timeout = 5000");
    // WAL lets readers and the writer work at once; it persists in the file and cannot be set inside a transaction.
    database.exec("PRAGMA journal_mode = WAL");
    database.exec("BEGIN IMMEDIATE");
    const version = database.prepare("PRAGMA user_version").get()?.user_version;
    if (!supportedVersions.includes(version)) {
      throw new Error(`Unsupported Librarium schema version: ${version}`);
    }
    // Apply the schema changes inside one transaction so stored data is kept.
    if (version === 0) {
      database.exec(`
        CREATE TABLE sentiment_results (
          companyId TEXT NOT NULL,
          sector TEXT NOT NULL,
          analysisType TEXT NOT NULL CHECK (analysisType = 'sentiment'),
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
      `);
    }
    if (version === 0 || version === 2) {
      // Version 3 added the runAt index that the API's date filters use.
      database.exec("CREATE INDEX sentiment_results_runAt ON sentiment_results (runAt)");
    }
    if (version === 0 || version === 2 || version === 3) {
      // Version 4 adds the market candles.
      database.exec(createCandleTable);
    }
    if (Number(version) < 13) {
      // Version 13 replaces the older data tables. Their rows are derived, so they are dropped and rebuilt by a refresh.
      database.exec("DROP TABLE IF EXISTS analysis_rows; DROP TABLE IF EXISTS global_analysis_rows");
      database.exec(createCompanyMarketSentimentDataTable);
    }
    if (version === 8) {
      // Version 9 turns the stored publication dates into UTC timestamps at noon.
      database.exec(`ALTER TABLE news_items ADD COLUMN ${publishedPrecisionColumn}`);
      database.exec("UPDATE news_items SET publishedAt = publishedAt || 'T12:00:00.000Z' WHERE length(publishedAt) = 10");
    } else if (Number(version) < 8) {
      database.exec(createNewsTables);
    }
    if (Number(version) < 11) {
      // The version 10 table had another key and only trial rows: it is replaced.
      if (version === 10) database.exec("DROP TABLE daily_news_sentiment");
      database.exec(createDailyNewsSentimentTable);
    }
    if (Number(version) < 14) database.exec(migrateToVersion14);
    if (version !== currentVersion) {
      database.exec(`PRAGMA user_version = ${currentVersion}`);
    }
    database.exec("COMMIT");
  } finally {
    database.close();
  }
}
