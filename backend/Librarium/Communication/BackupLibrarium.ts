// Writes a consistent, dated copy of the Librarium SQLite file into a backup directory.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

// Returns the path of librarium-YYYY-MM-DD.sqlite (UTC date); throws if that file already exists.
export function backupLibrarium(databasePath: string, backupDir: string, now: Date = new Date()): string {
  mkdirSync(backupDir, { recursive: true });
  const target = join(backupDir, `librarium-${now.toISOString().slice(0, 10)}.sqlite`);
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec("PRAGMA busy_timeout = 5000");
    // VACUUM INTO takes a path, not a bound parameter, so escape single quotes.
    database.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`);
  } finally {
    database.close();
  }
  return target;
}
