// Creates and versions the Librarium SQLite schema.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SENTIMENTS } from "../../Shared/types/AnalysisResultTypes.ts";

// The shared ratings are fixed lowercase words, so quoting them directly is safe.
const allowedSentiments = SENTIMENTS.map(value => `'${value}'`).join(", ");

export function initializeLibrarium(databasePath: string): void {
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  try {
    // Wait up to 5 seconds when another connection holds the file.
    database.exec("PRAGMA busy_timeout = 5000");
    database.exec("BEGIN IMMEDIATE");
    const version = database.prepare("PRAGMA user_version").get()?.user_version;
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
        PRAGMA user_version = 2;
      `);
    } else if (version !== 2) {
      throw new Error(`Unsupported Librarium schema version: ${version}`);
    }
    database.exec("COMMIT");
  } finally {
    database.close();
  }
}
