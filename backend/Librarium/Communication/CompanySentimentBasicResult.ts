// Saves and queries complete sentiment results in Librarium.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { SENTIMENTS, type CompanySentimentBasicResult, type CompanySentimentBasicResultFilters } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import { isPositiveWholeNumber, isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const busyTimeoutMs = 5_000;

function validateTimestamp(value: string): void {
  if (!isUtcTimestamp(value)) {
    throw new RangeError("Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
}

// Checks one stored row and stops the read with a message naming the row if it is not a valid result.
function readStoredResult(row: Record<string, unknown>): CompanySentimentBasicResult {
  const { companyId, sector, analysisType, promptId, provider, model, runAt, windowDays, sentiment, sourceCount,
    rationale } = row;
  const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
  const problem =
    !isText(companyId) ? "blank or missing company ID" :
    !SECTORS.some(value => value === sector) ? `unknown sector ${JSON.stringify(sector)}` :
    analysisType !== "company-sentiment-basic" ? `unknown analysis type ${JSON.stringify(analysisType)}` :
    !isText(promptId) ? "blank or missing prompt ID" :
    !isText(provider) ? "blank or missing provider" :
    !isText(model) ? "blank or missing model" :
    !isUtcTimestamp(runAt) ? "invalid run time" :
    !isPositiveWholeNumber(windowDays) ? "invalid window" :
    !SENTIMENTS.some(value => value === sentiment) ? `unknown sentiment ${JSON.stringify(sentiment)}` :
    typeof sourceCount !== "number" || !Number.isSafeInteger(sourceCount) || sourceCount < 0 ? "invalid source count" :
    !isText(rationale) ? "blank or missing rationale" :
    undefined;
  if (problem) {
    throw new Error(
      `Invalid stored result (${String(companyId)}, ${String(runAt)}, ${String(windowDays)} days): ${problem}.`,
    );
  }
  return row as unknown as CompanySentimentBasicResult;
}

export function saveCompanySentimentBasicResult(databasePath: string, results: readonly CompanySentimentBasicResult[]): void {
  if (results.length === 0) return;

  for (const result of results) {
    validateTimestamp(result.runAt);
    if (!isPositiveWholeNumber(result.windowDays) ||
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
      INSERT INTO company_sentiment_basic_result_table
        (companyId, sector, analysisType, provider, runAt, windowDays, promptId, model, sentiment, sourceCount, rationale)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (companyId, sector, analysisType, provider, runAt, windowDays) DO NOTHING
    `);
    const findExisting = database.prepare(`
      SELECT promptId, model, sentiment, sourceCount, rationale
      FROM company_sentiment_basic_result_table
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

export function findCompanySentimentBasicResult(
  databasePath: string,
  filters: CompanySentimentBasicResultFilters,
): CompanySentimentBasicResult[] {
  const { companyId, sector, promptId, windowDays, from, to, latest, limit } = filters;
  if (from !== undefined) validateTimestamp(from);
  if (to !== undefined) validateTimestamp(to);
  if (from !== undefined && to !== undefined && from >= to) {
    throw new RangeError("The start date must be earlier than the end date.");
  }
  if (limit !== undefined && !isPositiveWholeNumber(limit)) {
    throw new RangeError("The limit must be a positive whole number.");
  }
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
    // The latest row per company and window is the first of each partition, newest run first.
    const source = latest
      ? `(SELECT *, ROW_NUMBER() OVER (
           PARTITION BY companyId, windowDays ORDER BY runAt DESC, sector, analysisType, provider
         ) AS rank FROM company_sentiment_basic_result_table ${where}) WHERE rank = 1`
      : `company_sentiment_basic_result_table ${where}`;
    const rows = database.prepare(`
      SELECT companyId, sector, analysisType, promptId, provider, model, runAt, windowDays,
        sentiment, sourceCount, rationale
      FROM ${source}
      ORDER BY runAt DESC, companyId, sector, analysisType, provider, windowDays
      ${limit === undefined ? "" : "LIMIT ?"}
    `).all(...parameters, ...(limit === undefined ? [] : [limit]));
    return rows.map(readStoredResult);
  } finally {
    database.close();
  }
}
