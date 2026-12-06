// Saves and queries complete sentiment results in Librarium.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { SentimentResult, SentimentResultFilters } from "../../../Shared/types/AnalysisResultTypes";

function validateTimestamp(value: string): void {
  const date = new Date(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new RangeError("Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
}

export function saveSentimentResult(databasePath: string, result: SentimentResult): void {
  validateTimestamp(result.runAt);
  if (!Number.isSafeInteger(result.windowDays) || result.windowDays <= 0 ||
      !Number.isSafeInteger(result.sourceCount) || result.sourceCount < 0 ||
      !result.rationale.trim()) {
    throw new RangeError("Expected a positive window, a nonnegative source count, and a nonblank rationale.");
  }

  const { companyId, sector, analysisType, provider, runAt, windowDays, sentiment, sourceCount, rationale } = result;
  const key = [companyId, sector, analysisType, provider, runAt, windowDays];
  const database = new DatabaseSync(databasePath, { readOnly: false });
  try {
    database.exec("BEGIN IMMEDIATE");
    const { changes } = database.prepare(`
      INSERT INTO sentiment_results
        (companyId, sector, analysisType, provider, runAt, windowDays, sentiment, sourceCount, rationale)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (companyId, sector, analysisType, provider, runAt, windowDays) DO NOTHING
    `).run(...key, sentiment, sourceCount, rationale);

    if (!changes) {
      const existing = database.prepare(`
        SELECT sentiment, sourceCount, rationale
        FROM sentiment_results
        WHERE (companyId, sector, analysisType, provider, runAt, windowDays) = (?, ?, ?, ?, ?, ?)
      `).get(...key);
      if (existing?.sentiment !== sentiment || existing.sourceCount !== sourceCount ||
          existing.rationale !== rationale) {
        throw new Error("A different sentiment result already exists for this run.");
      }
    }
    database.exec("COMMIT");
  } finally {
    database.close();
  }
}

export function findSentimentResults(
  databasePath: string,
  filters: SentimentResultFilters = {},
): SentimentResult[] {
  const { companyId, sector, windowDays, from, to } = filters;
  if (from !== undefined) validateTimestamp(from);
  if (to !== undefined) validateTimestamp(to);
  const conditions = [
    ["companyId = ?", companyId],
    ["sector = ?", sector],
    ["windowDays = ?", windowDays],
    ["runAt >= ?", from],
    ["runAt < ?", to],
  ] as const;
  const clauses: string[] = [];
  const parameters: SQLInputValue[] = [];
  for (const [clause, value] of conditions) {
    if (value !== undefined) {
      clauses.push(clause);
      parameters.push(value);
    }
  }

  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = database.prepare(`
      SELECT companyId, sector, analysisType, provider, runAt, windowDays, sentiment, sourceCount, rationale
      FROM sentiment_results
      ${where}
      ORDER BY runAt DESC, companyId, sector, analysisType, provider, windowDays
    `).all(...parameters);
    // The STRICT schema fixes the column types and writes take the shared sector type.
    return rows.map(row => ({ ...row }) as unknown as SentimentResult);
  } finally {
    database.close();
  }
}
