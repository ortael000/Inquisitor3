// Runs and validates a DeepSeek sentiment analysis for one company and search window.
import { readFile } from "node:fs/promises";
import type { Sentiment, SentimentResult } from "../../Shared/types/AnalysisResultTypes.ts";
import type { Company } from "../../Shared/types/CompanyTypes.ts";
import type { RunFailure } from "../../Shared/types/RunResultTypes.ts";
import { getDeepSeekApiKey } from "../EnvVariable/deepSeekConfig.ts";
import { buildFinalPrompt } from "../Helpers/buildFinalPrompt.ts";

const promptSector = "nasdaq-ai";
const analysisType = "sentiment";
const supportedPromptId = `${promptSector}.${analysisType}`;
const deepSeekUrl = "https://api.deepseek.com/chat/completions";
const timeoutMs = 120_000;
const sentiments = [
  "very-optimistic", "optimistic", "neutral", "pessimistic", "very-pessimistic",
] satisfies Sentiment[];
const responseFormat = [
  "Perform a web search for this company before producing the assessment.",
  "Return only a JSON object with three required fields.",
  `sentiment: one of ${sentiments.join(", ")}.`,
  "sourceCount: the nonnegative integer count of distinct original sources that materially informed the rating.",
  "rationale: a nonblank string of two or three sentences explaining the rating.",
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

async function loadPromptBody(promptId: string, company: Company): Promise<string> {
  if (promptId !== supportedPromptId) throw new Error("Unknown sentiment prompt identifier.");
  if (company.sector !== promptSector) throw new Error("The company sector does not match the prompt.");

  let template: string;
  try {
    template = await readFile(new URL("../Prompts/nasdaq-ai.sentiment.md", import.meta.url), "utf8");
  } catch {
    throw new Error("The Nasdaq AI sentiment prompt could not be read.");
  }

  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(template);
  if (!frontMatter || !/^sector:[ \t]*nasdaq-ai[ \t]*\r?$/m.test(frontMatter[1]) ||
      !/^analysisType:[ \t]*sentiment[ \t]*\r?$/m.test(frontMatter[1])) {
    throw new Error("The prompt header does not match the registered sector and analysis type.");
  }
  return template.slice(frontMatter[0].length);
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

  const assessment = parseJson(content, "DeepSeek returned invalid assessment JSON.");
  if (!isRecord(assessment)) throw new Error("DeepSeek did not return an assessment object.");

  const sentiment = sentiments.find(value => value === assessment.sentiment);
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
    const rawPrompt = await loadPromptBody(promptId, company);
    const apiKey = getDeepSeekApiKey();
    const requestTime = new Date();
    const runAt = requestTime.toISOString();
    const windowStart = new Date(requestTime.getTime() - windowDays * 86_400_000);
    if (!Number.isFinite(windowStart.getTime())) {
      throw new Error("The search window cannot be represented as UTC dates.");
    }
    const datedInstructions = [
      `The current UTC time is ${runAt}. The exact search window starts at ${windowStart.toISOString()} and ends at ${runAt}.`,
      "Use only developments first made public within these UTC bounds to support the rating. Include the date and year of each key development in the rationale.",
      responseFormat,
    ].join("\n");
    const prompt = buildFinalPrompt(rawPrompt, company.name, windowDays, datedInstructions);
    const signal = AbortSignal.timeout(timeoutMs);
    let response: Response;
    let body: string;
    try {
      response = await fetch(deepSeekUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "deepseek-flash",
          messages: [{ role: "user", content: prompt }],
          tools: [{ type: "deepseek_web_search" }],
          response_format: { type: "text" },
        }),
        signal,
      });
      body = response.ok ? await response.text() : "";
    } catch {
      throw new Error(signal.aborted ? "The DeepSeek request timed out." : "The DeepSeek request failed.");
    }

    if (!response.ok) throw new Error(`DeepSeek returned HTTP ${response.status}.`);
    const assessment = readAssessment(parseJson(body, "DeepSeek returned an invalid response body."));
    return {
      ok: true,
      result: { companyId, sector: promptSector, analysisType, provider: "deepseek", runAt, windowDays, ...assessment },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The sentiment analysis failed.";
    return { ok: false, failure: { companyId, reason } };
  }
}
