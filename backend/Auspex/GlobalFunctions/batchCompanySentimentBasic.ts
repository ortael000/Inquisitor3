// Runs DeepSeek sentiment analysis for a sector in groups of companies (DEEPSEEK_GROUP_SIZE, default 5).
import type { CompanySentimentBasicResult } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Sector } from "../../Shared/types/domain/SectorTypes.ts";
import { COMPANIES, isCompanyInSector } from "../../Shared/ValueList/Companies.ts";
import { isPositiveWholeNumber } from "../../Shared/Helpers/valueChecks.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";
import { SENTIMENT_WINDOWS_DAYS } from "../../Shared/ValueList/SentimentWindows.ts";
import { callCompanySentimentBasic } from "../CallFunctions/callCompanySentimentBasic.ts";
import { getDeepSeekGroupSize } from "../EnvVariable/deepSeekConfig.ts";

export async function batchCompanySentimentBasic(
  sector: Sector,
  windowsDays: readonly number[] = SENTIMENT_WINDOWS_DAYS,
): Promise<CompanySentimentBasicResult[]> {
  // Check the sector and windows before making any calls.
  if (!SECTORS.includes(sector)) throw new Error("The sector must be a known sector.");
  const promptId = `${sector}.sentiment`;

  if (
    windowsDays.length === 0 ||
    windowsDays.some(days => !isPositiveWholeNumber(days)) ||
    new Set(windowsDays).size !== windowsDays.length
  ) {
    throw new Error("Provide one or more distinct positive whole numbers of days.");
  }

  const companies = COMPANIES.filter(company => isCompanyInSector(company, sector));
  const results: CompanySentimentBasicResult[] = [];
  const groupSize = getDeepSeekGroupSize();

  for (const days of windowsDays) {
    for (let start = 0; start < companies.length; start += groupSize) {
      // Start up to groupSize calls together and wait for the group to finish.
      const group = companies.slice(start, start + groupSize);
      const outcomes = await Promise.all(
        group.map(company => callCompanySentimentBasic(promptId, company, days)),
      );

      for (const outcome of outcomes) {
        if (outcome.ok) {
          results.push(outcome.result);
          console.log(`[${sector}] Validated sentiment results queued (${results.length}).`);
        } else {
          const { companyId, reason } = outcome.failure;
          console.error(`[${sector}] ${companyId}, ${days}-day window failed: ${reason}`);
        }
      }
    }
  }

  return results;
}
