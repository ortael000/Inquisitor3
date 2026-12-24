// Rates one company's stored news of one UTC day with DeepSeek, without web search.
import { SENTIMENT_SCORES } from "../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import type { CompanySentimentNewsResult, CompanySentimentNewsInput } from "../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { SENTIMENTS } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { RunFailure } from "../../Shared/types/workflows/RunResultTypes.ts";
import { latestTimestamp } from "../../Shared/Helpers/latestTimestamp.ts";
import { getDeepSeekApiKey } from "../EnvVariable/deepSeekConfig.ts";
import { askDeepSeek } from "../Helpers/askDeepSeek.ts";
import { buildDailyNewsPrompt } from "../Helpers/buildDailyNewsPrompt.ts";
import { buildNewsItemPublishedAt } from "../Helpers/buildNewsItemPublishedAt.ts";
import { loadPromptBody } from "../Helpers/loadPromptBody.ts";
import { deepSeekModel } from "../Helpers/postToDeepSeek.ts";

export type DailyNewsCallOutcome =
  | { ok: true; result: CompanySentimentNewsResult }
  | { ok: false; failure: RunFailure };

export function readDailyNewsAssessment(answer: Record<string, unknown>): Pick<CompanySentimentNewsResult, "sentiment" | "rationale"> {
  const { score, rationale } = answer;
  const sentiment = SENTIMENTS.find(value => SENTIMENT_SCORES[value] === score);
  if (typeof score !== "number" || !sentiment) throw new Error("DeepSeek returned an invalid score.");
  if (typeof rationale !== "string" || !rationale.trim()) {
    throw new Error("DeepSeek returned a missing or blank rationale.");
  }
  return { sentiment, rationale };
}

export async function callCompanySentimentNews(input: CompanySentimentNewsInput): Promise<DailyNewsCallOutcome> {
  const { company, day, articles } = input;
  try {
    const { body, sector } = await loadPromptBody(`${company.sector}.dailynews`, company, "dailynews");
    const prompt = buildDailyNewsPrompt(body, input);
    const apiKey = getDeepSeekApiKey();
    const runAt = new Date().toISOString();
    // A publication time later than the run (an article with an exact time in the future) is brought back to the run.
    const latestPublishedTime = latestTimestamp(articles.map(buildNewsItemPublishedAt));
    const latestPublishedAt = latestPublishedTime < runAt ? latestPublishedTime : runAt;
    const assessment = await askDeepSeek(apiKey, prompt, readDailyNewsAssessment, { webSearch: false });
    return {
      ok: true,
      result: {
        ...assessment, companyId: company.companyId, sector, day, articleCount: articles.length,
        latestCollectedAt: latestTimestamp(articles.map(article => article.collectedAt)), latestPublishedAt,
        provider: "deepseek", model: deepSeekModel, runAt,
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The daily news analysis failed.";
    return { ok: false, failure: { companyId: company.companyId, reason } };
  }
}
