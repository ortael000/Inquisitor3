// Runs sentiment research for the sector named by --sector and saves the results to Librarium.
import { parseArgs } from "node:util";
import { batchCompanyAnalysis, callCompanySentimentBasic } from "../../../Auspex/index.ts";
import { saveCompanySentimentBasicResult } from "../../../Librarium/Communication/CompanySentimentBasicResult.ts";
import { selectCompanyFromSector } from "../../../Shared/Helpers/selectCompanyFromSector.ts";
import { isPositiveWholeNumber } from "../../../Shared/Helpers/valueChecks.ts";
import type { CompanySentimentBasicResult } from "../../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Sector } from "../../../Shared/types/domain/SectorTypes.ts";
import { SECTORS } from "../../../Shared/ValueList/Sectors.ts";
import { SENTIMENT_WINDOWS_DAYS } from "../../../Shared/ValueList/SentimentWindows.ts";
import { runAndSaveAnalysis } from "./runAndSaveAnalysis.ts";

// One call per window and company, window by window. Failed calls are logged and left out of the results.
async function runSector(
  sector: Sector,
  windowsDays: readonly number[] = SENTIMENT_WINDOWS_DAYS,
): Promise<CompanySentimentBasicResult[]> {
  if (
    windowsDays.length === 0 ||
    windowsDays.some(days => !isPositiveWholeNumber(days)) ||
    new Set(windowsDays).size !== windowsDays.length
  ) {
    throw new Error("Provide one or more distinct positive whole numbers of days.");
  }

  const companies = selectCompanyFromSector(sector);
  const items = windowsDays.flatMap(days => companies.map(company => ({ company, days })));
  let resultCount = 0;
  const outcomes = await batchCompanyAnalysis(
    items,
    ({ company, days }) => callCompanySentimentBasic(`${sector}.sentiment`, company, days),
    (outcome, { days }) => {
      if (outcome.ok) {
        console.log(`[${sector}] Validated sentiment results queued (${++resultCount}).`);
      } else {
        const { companyId, reason } = outcome.failure;
        console.error(`[${sector}] ${companyId}, ${days}-day window failed: ${reason}`);
      }
    },
  );
  return outcomes.flatMap(outcome => outcome.ok ? [outcome.result] : []);
}

try {
  const { values } = parseArgs({ options: { sector: { type: "string" } } });
  const sector = SECTORS.find(value => value === values.sector);
  if (!sector) throw new Error(`Provide --sector as one of: ${SECTORS.join(", ")}.`);
  const processedCount = await runAndSaveAnalysis({
    run: () => runSector(sector),
    save: saveCompanySentimentBasicResult,
  });
  console.log(`${sector} sentiment complete. ${processedCount} results processed.`);
} catch (error) {
  console.error("Sector sentiment run failed:", error);
  process.exitCode = 1;
}
