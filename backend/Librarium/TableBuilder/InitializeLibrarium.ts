// Creates and versions the Librarium SQLite schema.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function initializeLibrarium(databasePath: string): void {
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  try {
    database.exec("BEGIN IMMEDIATE");
    const version = database.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0) {
      database.exec(`
        CREATE TABLE sentiment_results (
          companyId TEXT NOT NULL,
          sector TEXT NOT NULL,
          analysisType TEXT NOT NULL CHECK (analysisType = 'sentiment'),
          provider TEXT NOT NULL,
          runAt TEXT NOT NULL,
          windowDays INTEGER NOT NULL CHECK (windowDays > 0),
          sentiment TEXT NOT NULL CHECK (sentiment IN (
            'very-optimistic', 'optimistic', 'neutral', 'pessimistic', 'very-pessimistic'
          )),
          sourceCount INTEGER NOT NULL CHECK (sourceCount >= 0),
          rationale TEXT NOT NULL CHECK (length(trim(rationale)) > 0),
          PRIMARY KEY (companyId, sector, analysisType, provider, runAt, windowDays)
        ) STRICT;
        PRAGMA user_version = 1;
      `);
    } else if (version !== 1) {
      throw new Error(`Unsupported Librarium schema version: ${version}`);
    }
    database.exec("COMMIT");
  } finally {
    database.close();
  }
}
