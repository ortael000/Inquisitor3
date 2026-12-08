// Runs and validates a DeepSeek sentiment analysis for one company and search window.
import { SENTIMENTS, type SentimentResult } from "../../Shared/types/AnalysisResultTypes.ts";
import type { Company } from "../../Shared/types/CompanyTypes.ts";
import type { RunFailure } from "../../Shared/types/RunResultTypes.ts";
import { getDeepSeekApiKey } from "../EnvVariable/deepSeekConfig.ts";
import { buildFinalPrompt } from "../Helpers/buildFinalPrompt.ts";
import { loadPromptBody } from "../Helpers/loadPromptBody.ts";
import { deepSeekModel, postToDeepSeek } from "../Helpers/postToDeepSeek.ts";

const analysisType = "sentiment";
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
  | { ok: true; result: SentimentResult }
  | { ok: false; failure: RunFailure };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(text: string, reason: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(reason);
  }
}

function readAssessment(response: unknown): Pick<SentimentResult, "sentiment" | "sourceCount" | "rationale"> {
  const choice: unknown = isRecord(response) && Array.isArray(response.choices) ? response.choices[0] : undefined;
  if (!isRecord(choice) || choice.finish_reason !== "stop" || !isRecord(choice.message)) {
    throw new Error("DeepSeek did not return a completed response.");
  }

  const { content, server_tool_calls: steps } = choice.message;
  const searched = Array.isArray(steps) && steps.some((step: unknown) =>
    isRecord(step) && Array.isArray(step.calls) && step.calls.some((call: unknown) =>
      isRecord(call) && call.type === "deepseek_web_search" &&
      call.status === "completed" && isRecord(call.action) && call.action.type === "search",
    ),
  );
  if (!searched) throw new Error("DeepSeek did not complete a web search.");
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("DeepSeek returned an empty assessment.");
  }

  // Ignore code fences or text around the object; the fields are still checked strictly below.
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end < start) throw new Error("DeepSeek did not return an assessment object.");
  const assessment = parseJson(content.slice(start, end + 1), "DeepSeek returned invalid assessment JSON.");
  if (!isRecord(assessment)) throw new Error("DeepSeek did not return an assessment object.");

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

export async function callDeepSeekSentiment(
  promptId: string,
  company: Company,
  windowDays: number,
): Promise<SentimentCallOutcome> {
  const { companyId } = company;
  try {
    const rawPrompt = await loadPromptBody(promptId, company, analysisType);
    const apiKey = getDeepSeekApiKey();
    const runAt = new Date().toISOString();
    const prompt = buildFinalPrompt(rawPrompt, company.name, windowDays, runAt, responseFormat);
    const body = await postToDeepSeek(apiKey, prompt);
    const assessment = readAssessment(parseJson(body, "DeepSeek returned an invalid response body."));
    return {
      ok: true,
      result: {
        companyId, sector: company.sector, analysisType, promptId,
        provider: "deepseek", model: deepSeekModel, runAt, windowDays, ...assessment,
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The sentiment analysis failed.";
    return { ok: false, failure: { companyId, reason } };
  }
}
