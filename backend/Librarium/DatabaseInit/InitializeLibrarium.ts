// Creates and versions the Librarium SQLite schema.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { COMPANY_MARKET_SENTIMENT_DATA_COLUMNS } from "../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import { COMPANY_SENTIMENT_BASIC_RESULT_COLUMNS } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import { COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS } from "../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { MARKET_CANDLE_COLUMNS } from "../../Shared/types/domain/CandleTypes.ts";
import { NEWS_ITEM_COLUMNS } from "../../Shared/types/news/NewsTypes.ts";
import { CALL_LOG_COLUMNS } from "../../Shared/types/workflows/CallLogTypes.ts";
import { buildTable } from "./buildTable.ts";

// The column descriptions live in Shared beside their types. Keys and rules across columns are given here.
// WITHOUT ROWID stores the rows in primary key order.

// One row per company, interval, and start time.
const createCandleTable = buildTable("market_candle_table", MARKET_CANDLE_COLUMNS, {
  checks: ["high >= low"],
  primaryKey: ["companyId", "interval", "startAt"],
  withoutRowid: true,
  quotedName: true,
});

// One row per company and 1h candle.
const createCompanyMarketSentimentDataTable = buildTable(
  "company_market_sentiment_data_table",
  COMPANY_MARKET_SENTIMENT_DATA_COLUMNS,
  { checks: ["high >= low"], primaryKey: ["companyId", "interval", "startAt"], withoutRowid: true },
);

// The link table has no shared type, so its columns are described here.
const createNewsTables = [
  buildTable("news_item_table", NEWS_ITEM_COLUMNS, { quotedName: true }),
  buildTable("news_item_company_table", {
    newsId: { type: "INTEGER", references: '"news_item_table" (id)' },
    companyId: { type: "TEXT" },
  }, { primaryKey: ["newsId", "companyId"], withoutRowid: true, quotedName: true }),
].join("");

const createCallLogTable = buildTable("call_log_table", CALL_LOG_COLUMNS, {
  checks: ["companyId IS NOT NULL OR sector IS NOT NULL"],
  indexes: [{ name: "call_log_table_callType_runAt", columns: ["callType", "runAt"] }],
});

const createSentimentBasicTable = buildTable("company_sentiment_basic_result_table", COMPANY_SENTIMENT_BASIC_RESULT_COLUMNS, {
  primaryKey: ["companyId", "sector", "analysisType", "provider", "runAt", "windowDays"],
  indexes: [{ name: "company_sentiment_basic_result_runAt", columns: ["runAt"] }],
});

// A day can be rated again when its articles change: the key holds their latest collection time and their count.
// Version 14 has no latestPublishedAt column; the first migration step adds it.
const { latestPublishedAt: _addedInVersion15, ...sentimentNewsColumnsVersion14 } = COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS;
const createSentimentNewsTable = buildTable("company_sentiment_news_result_table", sentimentNewsColumnsVersion14, {
  checks: ["latestCollectedAt <= runAt"],
  primaryKey: ["companyId", "day", "latestCollectedAt", "articleCount"],
  withoutRowid: true,
  quotedName: true,
});

// Version 15 adds latestPublishedAt. The table is rebuilt so that the column keeps its NOT NULL rule. A rating of a file
// of version 14 gets the latest publication time of its articles, with a day-only article at the end of its day, and never
// later than its run. A rating without a matching article gets the end of its day, capped the same way.
const endOfDay = "r.day || 'T23:59:59.999Z'";
const sentimentNewsColumnNames = Object.keys(COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS);
const addPublishedTimeStep = `
  ALTER TABLE company_sentiment_news_result_table RENAME TO company_sentiment_news_result_table_old;
${buildTable("company_sentiment_news_result_table", COMPANY_SENTIMENT_NEWS_RESULT_COLUMNS, {
  checks: ["latestCollectedAt <= runAt", "latestPublishedAt <= runAt"],
  primaryKey: ["companyId", "day", "latestCollectedAt", "articleCount"],
  withoutRowid: true,
  quotedName: true,
})}
  INSERT INTO company_sentiment_news_result_table (${sentimentNewsColumnNames.join(", ")})
  SELECT ${sentimentNewsColumnNames.map(name => name === "latestPublishedAt" ? `min(r.runAt, COALESCE((
    SELECT max(CASE WHEN item.publishedPrecision = 'day' THEN ${endOfDay} ELSE item.publishedAt END)
    FROM news_item_company_table link JOIN news_item_table item ON item.id = link.newsId
    WHERE link.companyId = r.companyId AND substr(item.publishedAt, 1, 10) = r.day AND item.collectedAt <= r.latestCollectedAt
  ), ${endOfDay})) AS latestPublishedAt` : `r.${name}`).join(", ")}
  FROM company_sentiment_news_result_table_old r;
  DROP TABLE company_sentiment_news_result_table_old;
`;

const createTables = [
  createCandleTable, createCompanyMarketSentimentDataTable, createNewsTables, createCallLogTable,
  createSentimentBasicTable, createSentimentNewsTable,
];

// The tables above are version 14. Step 0 upgrades 14 to 15, step 1 upgrades 15 to 16, and so on.
const baseVersion = 14;
const migrationSteps: readonly string[] = [addPublishedTimeStep];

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
