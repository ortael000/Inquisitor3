// Runs sentiment research for the sector named by --sector, or for every sector with --all, and saves each sector's results to Librarium.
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

// Calls that failed in every sector run so far, so that the command can exit with code 1 after saving what succeeded.
let failedCallCount = 0;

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
  const results = outcomes.flatMap(outcome => outcome.ok ? [outcome.result] : []);
  failedCallCount += items.length - results.length;
  return results;
}

try {
  const { values } = parseArgs({ options: { sector: { type: "string" }, all: { type: "boolean" } } });
  // Running every sector is costly, so it has to be asked for explicitly.
  if (values.all ? values.sector !== undefined : !SECTORS.some(value => value === values.sector)) {
    throw new Error(`Provide either --all, or --sector as one of: ${SECTORS.join(", ")}.`);
  }
  const sectors = values.all ? SECTORS : SECTORS.filter(value => value === values.sector);
  // One sector after another, so a finished sector stays saved if a later one fails.
  for (const sector of sectors) {
    const processedCount = await runAndSaveAnalysis({
      run: () => runSector(sector),
      save: saveCompanySentimentBasicResult,
    });
    console.log(`${sector} sentiment complete. ${processedCount} results processed.`);
  }
  if (failedCallCount > 0) {
    console.error(`${failedCallCount} sentiment calls failed or returned nothing usable.`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error("Sector sentiment run failed:", error);
  process.exitCode = 1;
}
