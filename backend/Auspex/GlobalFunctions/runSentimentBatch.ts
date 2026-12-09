// Runs DeepSeek sentiment analysis for a sector in groups of up to three companies.
import type { SentimentResult } from "../../Shared/types/AnalysisResultTypes.ts";
import type { Sector } from "../../Shared/types/SectorTypes.ts";
import { COMPANIES } from "../../Shared/ValueList/Companies.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";
import { SENTIMENT_WINDOWS_DAYS } from "../../Shared/ValueList/SentimentWindows.ts";
import { callDeepSeekSentiment } from "../CallFunctions/callDeepSeekSentiment.ts";

export async function runSentimentBatch(
  sector: Sector,
  promptId: string,
  windowsDays: readonly number[] = SENTIMENT_WINDOWS_DAYS,
): Promise<SentimentResult[]> {
  // Check the prompt and windows before making any calls.
  if (!SECTORS.includes(sector) || promptId !== `${sector}.sentiment`) {
    throw new Error("The prompt ID must match a known sector.");
  }

  if (
    windowsDays.length === 0 ||
    windowsDays.some(days => !Number.isSafeInteger(days) || days < 1) ||
    new Set(windowsDays).size !== windowsDays.length
  ) {
    throw new Error("Provide one or more distinct positive whole numbers of days.");
  }

  const companies = COMPANIES.filter(company => company.sector === sector);
  const results: SentimentResult[] = [];
  const groupSize = 3;

  for (const days of windowsDays) {
    for (let start = 0; start < companies.length; start += groupSize) {
      // Start up to three calls together and wait for the group to finish.
      const group = companies.slice(start, start + groupSize);
      const outcomes = await Promise.all(
        group.map(company => callDeepSeekSentiment(promptId, company, days)),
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
