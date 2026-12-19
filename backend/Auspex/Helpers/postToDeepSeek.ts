// Sends one DeepSeek request (with web search unless turned off) and reports whether a failure is worth retrying.
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";
import { getDeepSeekModel } from "../EnvVariable/deepSeekConfig.ts";

const deepSeekUrl = "https://api.deepseek.com/chat/completions";
export const deepSeekModel = getDeepSeekModel();
const maxErrorDetail = 200;

// A failed request. `retryable` is true for a timeout, a network failure, HTTP 429, and HTTP 5xx.
export class DeepSeekRequestError extends Error {
  readonly retryable: boolean;
  readonly retryAfterMs: number | undefined;

  constructor(message: string, retryable: boolean, retryAfterMs?: number) {
    super(message);
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

// Reads the Retry-After header (seconds or HTTP date) into milliseconds, or undefined when absent or invalid.
function readRetryAfterMs(response: Response): number | undefined {
  const header = response.headers.get("retry-after")?.trim();
  if (!header) return undefined;
  const waitMs = /^\d+$/.test(header) ? Number(header) * 1_000 : Date.parse(header) - Date.now();
  return Number.isFinite(waitMs) && waitMs >= 0 ? waitMs : undefined;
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

// Makes exactly one call, with its own timeout, and never retries: `askDeepSeek` owns the retries.
export async function postToDeepSeek(apiKey: string, prompt: string, webSearch: boolean, timeoutMs: number): Promise<string> {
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
        ...(webSearch ? { tools: [{ type: "deepseek_web_search" }] } : {}),
        response_format: { type: "text" },
      }),
      signal,
    });
    body = await response.text();
  } catch {
    throw new DeepSeekRequestError(signal.aborted ? "The DeepSeek request timed out." : "The DeepSeek request failed.", true);
  }
  if (response.ok) return body;
  throw new DeepSeekRequestError(
    `DeepSeek returned HTTP ${response.status}${describeErrorBody(body)}.`,
    response.status === 429 || response.status >= 500,
    readRetryAfterMs(response),
  );
}
