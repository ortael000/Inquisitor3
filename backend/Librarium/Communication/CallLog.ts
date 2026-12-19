// Records external calls in the Librarium call log.
import { DatabaseSync } from "node:sqlite";
import type { NewCallLog } from "../../Shared/types/workflows/CallLogTypes.ts";

const busyTimeoutMs = 5_000;

/** Adds one entry on an open connection, so a caller can include it in its transaction. Returns its id. */
export function insertCallLog(database: DatabaseSync, log: NewCallLog): number {
  const { lastInsertRowid } = database.prepare(`
    INSERT INTO call_log_table (runAt, callType, companyId, sector, ok, errorMessage, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(log.runAt, log.callType, log.companyId, log.sector, log.ok ? 1 : 0, log.errorMessage,
    JSON.stringify(log.details));
  return Number(lastInsertRowid);
}

/** Returns the id assigned to the entry. */
export function saveCallLog(databasePath: string, log: NewCallLog): number {
  const database = new DatabaseSync(databasePath);
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    return insertCallLog(database, log);
  } finally {
    database.close();
  }
}
