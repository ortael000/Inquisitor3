// Rates the stored news of several company-days with DeepSeek, a few at a time (DEEPSEEK_GROUP_SIZE, default 5).
import type { CompanySentimentNewsResult, CompanySentimentNewsInput } from "../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { callCompanySentimentNews } from "../CallFunctions/callCompanySentimentNews.ts";
import { getDeepSeekGroupSize } from "../EnvVariable/deepSeekConfig.ts";

/** Failed company-days are logged and skipped; they never stop the others. */
export async function batchCompanySentimentNews(
  inputs: readonly CompanySentimentNewsInput[],
): Promise<CompanySentimentNewsResult[]> {
  const results: CompanySentimentNewsResult[] = [];
  const groupSize = getDeepSeekGroupSize();

  for (let start = 0; start < inputs.length; start += groupSize) {
    // Start up to groupSize calls together and wait for the group to finish.
    const group = inputs.slice(start, start + groupSize);
    const outcomes = await Promise.all(group.map(input => callCompanySentimentNews(input)));
    outcomes.forEach((outcome, index) => {
      if (outcome.ok) {
        results.push(outcome.result);
      } else {
        const { company, day } = group[index];
        console.error(`${company.companyId}, ${day} failed: ${outcome.failure.reason}`);
      }
    });
  }

  return results;
}
