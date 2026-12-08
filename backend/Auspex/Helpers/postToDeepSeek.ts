// Sends a DeepSeek web-search request with the configured timeout and retry policy.
import { setTimeout as sleep } from "node:timers/promises";

const deepSeekUrl = "https://api.deepseek.com/chat/completions";
export const deepSeekModel = "deepseek-flash";
const timeoutMs = 120_000;
const retryDelaysMs = [2_000, 5_000];
const maxErrorDetail = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

// Retries rate limits, server errors, and network failures; other errors and timeouts fail at once.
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
      if (signal.aborted) throw new Error("The DeepSeek request timed out.");
      if (canRetry) {
        await sleep(retryDelaysMs[attempt]);
        continue;
      }
      throw new Error("The DeepSeek request failed.");
    }

    if (response.ok) return body;
    if (canRetry && (response.status === 429 || response.status >= 500)) {
      await sleep(retryDelaysMs[attempt]);
      continue;
    }
    throw new Error(`DeepSeek returned HTTP ${response.status}${describeErrorBody(body)}.`);
  }
}
