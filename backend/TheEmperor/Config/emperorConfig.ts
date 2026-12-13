// Reads the data folder, host, and port from the process environment, defaulting to the local dev setup.
import { env } from "node:process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const defaultDataDir = fileURLToPath(new URL("../../Librarium/Database", import.meta.url));

// Returns the SQLite file path inside DATA_DIR (default backend/Librarium/Database).
export function getDatabasePath(): string {
  const dataDir = env.DATA_DIR?.trim();
  return join(dataDir ? resolve(dataDir) : defaultDataDir, "librarium.sqlite");
}

// Returns the address the API binds to from HOST (default 127.0.0.1).
export function getHost(): string {
  return env.HOST?.trim() || "127.0.0.1";
}

// Returns the API port from PORT (default 3000).
export function getPort(): number {
  const raw = env.PORT?.trim();
  if (!raw) return 3000;
  const port = Number(raw);
  if (!/^\d+$/.test(raw) || port > 65_535) throw new Error("PORT must be a whole number from 0 to 65535.");
  return port;
}
