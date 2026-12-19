// Sends one prompt (with web search unless turned off) to DeepSeek and reads the answer. This is the only place that retries.
import { setTimeout as sleep } from "node:timers/promises";
import { getDeepSeekTimeoutMs } from "../EnvVariable/deepSeekConfig.ts";
import { DeepSeekRequestError, postToDeepSeek } from "./postToDeepSeek.ts";
import { readDeepSeekSearchResponse } from "./readDeepSeekSearchResponse.ts";

const maxAttempts = 3;
const totalTimeoutMs = 300_000;
const retryDelaysMs = [2_000, 5_000];
const maxRetryAfterMs = 30_000;
const maxJitterMs = 1_000;

// Waits 2 s, then 5 s, or the Retry-After value (capped), plus a little jitter.
function retryDelay(error: DeepSeekRequestError, attempt: number): number {
  const baseMs = error.retryAfterMs === undefined ? retryDelaysMs[attempt] : Math.min(error.retryAfterMs, maxRetryAfterMs);
  return baseMs + Math.random() * maxJitterMs;
}

export async function askDeepSeek<TAnswer>(
  apiKey: string,
  prompt: string,
  readAnswer: (answer: Record<string, unknown>) => TAnswer,
  { webSearch = true }: { webSearch?: boolean } = {},
): Promise<TAnswer> {
  const callTimeoutMs = getDeepSeekTimeoutMs();
  const deadline = Date.now() + totalTimeoutMs;
  // At most `maxAttempts` calls and `totalTimeoutMs` in all. An unusable answer means invalid JSON, no web search, or fields the reader rejects.
  for (let attempt = 0; ; attempt++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new Error("DeepSeek did not answer within the overall time limit.");
    let delayMs = 0;
    try {
      const body = await postToDeepSeek(apiKey, prompt, webSearch, Math.min(callTimeoutMs, remainingMs));
      try {
        return readAnswer(readDeepSeekSearchResponse(body, webSearch));
      } catch (error) {
        if (attempt + 1 >= maxAttempts) throw error;
        continue;
      }
    } catch (error) {
      if (!(error instanceof DeepSeekRequestError) || !error.retryable || attempt + 1 >= maxAttempts) throw error;
      delayMs = retryDelay(error, attempt);
    }
    if (Date.now() + delayMs >= deadline) throw new Error("DeepSeek did not answer within the overall time limit.");
    await sleep(delayMs);
  }
}
