// Rates the stored news of several company-days with DeepSeek, a few at a time (DEEPSEEK_GROUP_SIZE, default 5).
import type { DailyNewsSentiment, DailyNewsSentimentInput } from "../../Shared/types/analysis-results/DailyNewsSentimentTypes.ts";
import { callDeepSeekDailyNews } from "../CallFunctions/callDeepSeekDailyNews.ts";
import { getDeepSeekGroupSize } from "../EnvVariable/deepSeekConfig.ts";

/** Failed company-days are logged and skipped; they never stop the others. */
export async function runDailyNewsSentimentBatch(
  inputs: readonly DailyNewsSentimentInput[],
): Promise<DailyNewsSentiment[]> {
  const results: DailyNewsSentiment[] = [];
  const groupSize = getDeepSeekGroupSize();

  for (let start = 0; start < inputs.length; start += groupSize) {
    // Start up to groupSize calls together and wait for the group to finish.
    const group = inputs.slice(start, start + groupSize);
    const outcomes = await Promise.all(group.map(input => callDeepSeekDailyNews(input)));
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
