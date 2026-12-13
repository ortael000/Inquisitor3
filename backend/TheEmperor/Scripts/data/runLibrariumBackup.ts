// Writes a dated backup of the Librarium database; the backup folder is argv[2] or BACKUP_DIR, default "backups" beside the database.
import { argv, env } from "node:process";
import { dirname, join, resolve } from "node:path";
import { getDatabasePath } from "../../Config/emperorConfig.ts";
import { backupLibrarium } from "../../../Librarium/Communication/BackupLibrarium.ts";

const databasePath = getDatabasePath();
const backupDir = resolve(argv[2] ?? (env.BACKUP_DIR?.trim() || join(dirname(databasePath), "backups")));
console.log(`Backup written to ${backupLibrarium(databasePath, backupDir)}`);
