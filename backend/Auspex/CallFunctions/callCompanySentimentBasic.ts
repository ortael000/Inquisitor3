// Runs and validates a DeepSeek sentiment analysis for one company and search window.
import { SENTIMENTS, type CompanySentimentBasicResult } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import type { RunFailure } from "../../Shared/types/workflows/RunResultTypes.ts";
import { callDeepSeekResearch } from "../Helpers/callDeepSeekResearch.ts";

const analysisType = "company-sentiment-basic";
// The prompt identifier and header still name the prompt kind "sentiment".
const promptType = "sentiment";
const responseFormat = [
  "Perform a web search for this company before producing the assessment.",
  "Return only a JSON object with three required fields.",
  `sentiment: one of ${SENTIMENTS.join(", ")}.`,
  "sourceCount: the nonnegative integer count of distinct original sources that materially informed the rating.",
  "rationale: a nonblank string of two or three sentences explaining the rating.",
  "Include the date and year of each key development in the rationale.",
  'Example: {"sentiment":"neutral","sourceCount":0,"rationale":"The search found no qualifying developments in the supplied window. The available evidence supports a neutral rating."}',
].join("\n");

type SentimentCallOutcome =
  | { ok: true; result: CompanySentimentBasicResult }
  | { ok: false; failure: RunFailure };

function readSentimentAssessment(assessment: Record<string, unknown>): Pick<CompanySentimentBasicResult, "sentiment" | "sourceCount" | "rationale"> {
  const sentiment = SENTIMENTS.find(value => value === assessment.sentiment);
  const { sourceCount, rationale } = assessment;
  if (!sentiment) throw new Error("DeepSeek returned an invalid sentiment rating.");
  if (typeof sourceCount !== "number" || !Number.isSafeInteger(sourceCount) || sourceCount < 0) {
    throw new Error("DeepSeek returned an invalid source count.");
  }
  if (typeof rationale !== "string" || !rationale.trim()) {
    throw new Error("DeepSeek returned a missing or blank rationale.");
  }
  if (sourceCount === 0 && sentiment !== "neutral") {
    throw new Error("An assessment with zero qualifying sources must be neutral.");
  }
  return { sentiment, sourceCount, rationale };
}

export function callCompanySentimentBasic(
  promptId: string,
  company: Company,
  windowDays: number,
): Promise<SentimentCallOutcome> {
  return callDeepSeekResearch({
    promptId,
    company,
    windowDays,
    analysisType,
    promptType,
    responseFormat,
    readAssessment: readSentimentAssessment,
  });
}
