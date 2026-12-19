// Rates the stored news of each pending company-day with DeepSeek and saves the ratings, one chunk at a time.
import { parseArgs } from "node:util";
import { batchCompanyAnalysis, callCompanySentimentNews } from "../../../Auspex/index.ts";
import { findCompanySentimentNewsPending, saveCompanySentimentNewsResult } from "../../../Librarium/Communication/CompanySentimentNewsResult.ts";
import { initializeLibrarium } from "../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import type { CompanySentimentNewsInput } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { SAVE_CHUNK_SIZE } from "../../../Shared/ValueList/DailyNewsLimits.ts";
import { getDatabasePath } from "../../Config/emperorConfig.ts";

try {
  const { values } = parseArgs({ options: { maxCompanyDays: { type: "string" }, excludeToday: { type: "boolean" } } });
  const raw = values.maxCompanyDays;
  const maxCompanyDays = raw === undefined ? Infinity : Number(raw);
  if (raw !== undefined && !(/^\d+$/.test(raw) && Number.isSafeInteger(maxCompanyDays) && maxCompanyDays > 0)) {
    throw new Error("--maxCompanyDays must be a positive whole number.");
  }

  const databasePath = getDatabasePath();
  initializeLibrarium(databasePath);
  const today = new Date().toISOString().slice(0, 10);
  const inputs: CompanySentimentNewsInput[] = [];
  for (const { companyId, day, articles } of findCompanySentimentNewsPending(databasePath, today, { includeToday: !values.excludeToday })) {
    const company = COMPANIES.find(entry => entry.companyId === companyId);
    if (company) inputs.push({ company, day, articles });
    else console.log(`${companyId}, ${day}: skipped, the company is not in the company list.`);
  }

  const selected = inputs.slice(0, maxCompanyDays);
  console.log(`Daily news sentiment: ${inputs.length} company-days pending, ${selected.length} selected.`);
  let savedCount = 0;
  for (let start = 0; start < selected.length; start += SAVE_CHUNK_SIZE) {
    const outcomes = await batchCompanyAnalysis(
      selected.slice(start, start + SAVE_CHUNK_SIZE),
      callCompanySentimentNews,
      (outcome, { company, day }) => {
        if (!outcome.ok) console.error(`${company.companyId}, ${day} failed: ${outcome.failure.reason}`);
      },
    );
    const results = outcomes.flatMap(outcome => outcome.ok ? [outcome.result] : []);
    saveCompanySentimentNewsResult(databasePath, results);
    savedCount += results.length;
    console.log(`Saved ${savedCount} ratings so far.`);
  }
  const failedCount = selected.length - savedCount;
  console.log(`Daily news sentiment: ${savedCount} saved, ${failedCount} failed.`);
  if (failedCount > 0) process.exitCode = 1;
} catch (error) {
  console.error("Daily news sentiment failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
