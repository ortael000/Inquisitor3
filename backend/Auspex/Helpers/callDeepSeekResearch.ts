// Runs one DeepSeek web-search analysis with the caller's answer format and field validator.
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import type { RunFailure } from "../../Shared/types/workflows/RunResultTypes.ts";
import type { Sector } from "../../Shared/types/domain/SectorTypes.ts";
import { getDeepSeekApiKey } from "../EnvVariable/deepSeekConfig.ts";
import { buildFinalPrompt } from "./buildFinalPrompt.ts";
import { loadPromptBody } from "./loadPromptBody.ts";
import { DeepSeekTimeoutError, deepSeekModel, postToDeepSeek } from "./postToDeepSeek.ts";
import { readDeepSeekSearchResponse } from "./readDeepSeekSearchResponse.ts";

type DeepSeekResearchInput<TAnalysisType extends string, TFields extends object> = {
  promptId: string;
  company: Company;
  windowDays: number;
  analysisType: TAnalysisType;
  responseFormat: string;
  readAssessment: (answer: Record<string, unknown>) => TFields;
};

type DeepSeekResearchOutcome<TAnalysisType extends string, TFields extends object> =
  | {
    ok: true;
    result: TFields & {
      companyId: string;
      sector: Sector;
      analysisType: TAnalysisType;
      promptId: string;
      provider: "deepseek";
      model: string;
      runAt: string;
      windowDays: number;
    };
  }
  | { ok: false; failure: RunFailure };

const extraAttempts = 1;

export async function callDeepSeekResearch<TAnalysisType extends string, TFields extends object>(
  { promptId, company, windowDays, analysisType, responseFormat, readAssessment }:
    DeepSeekResearchInput<TAnalysisType, TFields>,
): Promise<DeepSeekResearchOutcome<TAnalysisType, TFields>> {
  const { companyId } = company;
  try {
    const { body: rawPrompt, sector } = await loadPromptBody(promptId, company, analysisType);
    const apiKey = getDeepSeekApiKey();
    const runAt = new Date().toISOString();
    const prompt = buildFinalPrompt(rawPrompt, company.name, windowDays, runAt, responseFormat);
    let assessment: TFields;
    // One extra attempt for a timeout or an unusable model answer (invalid JSON, no search, invalid fields).
    for (let attempt = 0; ; attempt++) {
      let body: string;
      try {
        body = await postToDeepSeek(apiKey, prompt);
      } catch (error) {
        if (error instanceof DeepSeekTimeoutError && attempt < extraAttempts) continue;
        throw error;
      }
      try {
        assessment = readAssessment(readDeepSeekSearchResponse(body));
        break;
      } catch (error) {
        if (attempt < extraAttempts) continue;
        throw error;
      }
    }
    return {
      ok: true,
      result: {
        ...assessment, companyId, sector, analysisType, promptId,
        provider: "deepseek", model: deepSeekModel, runAt, windowDays,
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : `The ${analysisType} analysis failed.`;
    return { ok: false, failure: { companyId, reason } };
  }
}
