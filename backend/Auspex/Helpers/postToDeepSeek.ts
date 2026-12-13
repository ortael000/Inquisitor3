// Sends a DeepSeek web-search request with the configured timeout and retry policy.
import { setTimeout as sleep } from "node:timers/promises";
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";
import { getDeepSeekModel, getDeepSeekTimeoutMs } from "../EnvVariable/deepSeekConfig.ts";

const deepSeekUrl = "https://api.deepseek.com/chat/completions";
export const deepSeekModel = getDeepSeekModel();
const timeoutMs = getDeepSeekTimeoutMs();
const retryDelaysMs = [2_000, 5_000];
const maxRetryAfterMs = 30_000;
const maxJitterMs = 1_000;
const maxErrorDetail = 200;

export class DeepSeekTimeoutError extends Error {
  constructor() {
    super("The DeepSeek request timed out.");
  }
}

// Uses the Retry-After header (seconds or HTTP date) when present, capped, plus a little jitter.
function retryDelay(response: Response | undefined, attempt: number): number {
  const header = response?.headers.get("retry-after")?.trim();
  let delayMs = retryDelaysMs[attempt];
  if (header) {
    const waitMs = /^\d+$/.test(header) ? Number(header) * 1_000 : Date.parse(header) - Date.now();
    if (Number.isFinite(waitMs) && waitMs >= 0) delayMs = Math.min(waitMs, maxRetryAfterMs);
  }
  return delayMs + Math.random() * maxJitterMs;
}

function describeErrorBody(body: string): string {
  let message: unknown = body;
  try {
    const parsed: unknown = JSON.parse(body);
    if (isRecord(parsed) && isRecord(parsed.error)) message = parsed.error.message;
  } catch {
    // Not JSON: keep the raw text.
  }
  const text = typeof message === "string" ? message.replace(/\s+/g, " ").trim().slice(0, maxErrorDetail) : "";
  return text ? `: ${text}` : "";
}

// Retries rate limits, server errors, and network failures; other errors fail at once and a timeout throws DeepSeekTimeoutError.
export async function postToDeepSeek(apiKey: string, prompt: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const canRetry = attempt < retryDelaysMs.length;
    const signal = AbortSignal.timeout(timeoutMs);
    let response: Response;
    let body: string;
    try {
      response = await fetch(deepSeekUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: deepSeekModel,
          messages: [{ role: "user", content: prompt }],
          tools: [{ type: "deepseek_web_search" }],
          response_format: { type: "text" },
        }),
        signal,
      });
      body = await response.text();
    } catch {
      if (signal.aborted) throw new DeepSeekTimeoutError();
      if (canRetry) {
        await sleep(retryDelay(undefined, attempt));
        continue;
      }
      throw new Error("The DeepSeek request failed.");
    }

    if (response.ok) return body;
    if (canRetry && (response.status === 429 || response.status >= 500)) {
      await sleep(retryDelay(response, attempt));
      continue;
    }
    throw new Error(`DeepSeek returned HTTP ${response.status}${describeErrorBody(body)}.`);
  }
}
