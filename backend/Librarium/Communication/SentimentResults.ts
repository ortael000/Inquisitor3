// Saves and queries complete sentiment results in Librarium.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { SENTIMENTS, type SentimentResult, type SentimentResultFilters } from "../../Shared/types/AnalysisResultTypes.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const busyTimeoutMs = 5_000;

function validateTimestamp(value: string): void {
  const date = new Date(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new RangeError("Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    validateTimestamp(value);
    return true;
  } catch {
    return false;
  }
}

// Checks one stored row and stops the read with a message naming the row if it is not a valid result.
function readStoredResult(row: Record<string, unknown>): SentimentResult {
  const { companyId, sector, analysisType, promptId, provider, model, runAt, windowDays, sentiment, sourceCount,
    rationale } = row;
  const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
  const problem =
    !isText(companyId) ? "blank or missing company ID" :
    !SECTORS.some(value => value === sector) ? `unknown sector ${JSON.stringify(sector)}` :
    analysisType !== "sentiment" ? `unknown analysis type ${JSON.stringify(analysisType)}` :
    !isText(promptId) ? "blank or missing prompt ID" :
    !isText(provider) ? "blank or missing provider" :
    !isText(model) ? "blank or missing model" :
    !isTimestamp(runAt) ? "invalid run time" :
    typeof windowDays !== "number" || !Number.isSafeInteger(windowDays) || windowDays <= 0 ? "invalid window" :
    !SENTIMENTS.some(value => value === sentiment) ? `unknown sentiment ${JSON.stringify(sentiment)}` :
    typeof sourceCount !== "number" || !Number.isSafeInteger(sourceCount) || sourceCount < 0 ? "invalid source count" :
    !isText(rationale) ? "blank or missing rationale" :
    undefined;
  if (problem) {
    throw new Error(
      `Invalid stored result (${String(companyId)}, ${String(runAt)}, ${String(windowDays)} days): ${problem}.`,
    );
  }
  return row as unknown as SentimentResult;
}

export function saveSentimentResult(databasePath: string, result: SentimentResult): void {
  saveSentimentResults(databasePath, [result]);
}

export function saveSentimentResults(databasePath: string, results: readonly SentimentResult[]): void {
  if (results.length === 0) return;

  for (const result of results) {
    validateTimestamp(result.runAt);
    if (!Number.isSafeInteger(result.windowDays) || result.windowDays <= 0 ||
        !Number.isSafeInteger(result.sourceCount) || result.sourceCount < 0 ||
        !result.rationale.trim() || !result.promptId.trim() || !result.model.trim()) {
      throw new RangeError(
        "Expected a positive window, a nonnegative source count, and a nonblank rationale, prompt ID, and model.",
      );
    }
  }

  const database = new DatabaseSync(databasePath, { readOnly: false });
  try {
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    database.exec("BEGIN IMMEDIATE");
    const insert = database.prepare(`
      INSERT INTO sentiment_results
        (companyId, sector, analysisType, provider, runAt, windowDays, promptId, model, sentiment, sourceCount, rationale)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (companyId, sector, analysisType, provider, runAt, windowDays) DO NOTHING
    `);
    const findExisting = database.prepare(`
      SELECT promptId, model, sentiment, sourceCount, rationale
      FROM sentiment_results
      WHERE (companyId, sector, analysisType, provider, runAt, windowDays) = (?, ?, ?, ?, ?, ?)
    `);

    for (const result of results) {
      const {
        companyId, sector, analysisType, promptId, provider, model, runAt, windowDays, sentiment, sourceCount, rationale,
      } = result;
      const key = [companyId, sector, analysisType, provider, runAt, windowDays];
      const { changes } = insert.run(...key, promptId, model, sentiment, sourceCount, rationale);
      if (changes) continue;

      const existing = findExisting.get(...key);
      if (existing?.promptId !== promptId || existing.model !== model || existing.sentiment !== sentiment ||
          existing.sourceCount !== sourceCount || existing.rationale !== rationale) {
        throw new Error("A different sentiment result already exists for this run.");
      }
    }
    database.exec("COMMIT");
  } finally {
    // Closing also rolls back the transaction when a write or commit throws.
    database.close();
  }
}

export function findSentimentResults(
  databasePath: string,
  filters: SentimentResultFilters,
): SentimentResult[] {
  const { companyId, sector, promptId, windowDays, from, to } = filters;
  validateTimestamp(from);
  validateTimestamp(to);
  if (from >= to) throw new RangeError("The start date must be earlier than the end date.");
  const conditions = [
    ["companyId = ?", companyId],
    ["sector = ?", sector],
    ["promptId = ?", promptId],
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
    database.exec(`PRAGMA busy_timeout = ${busyTimeoutMs}`);
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = database.prepare(`
      SELECT companyId, sector, analysisType, promptId, provider, model, runAt, windowDays,
        sentiment, sourceCount, rationale
      FROM sentiment_results
      ${where}
      ORDER BY runAt DESC, companyId, sector, analysisType, provider, windowDays
    `).all(...parameters);
    return rows.map(readStoredResult);
  } finally {
    database.close();
  }
}
