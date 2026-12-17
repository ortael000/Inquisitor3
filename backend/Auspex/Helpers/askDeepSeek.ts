// Sends one web-search prompt to DeepSeek and reads the answer, with one extra attempt for a timeout or an unusable answer.
import { DeepSeekTimeoutError, postToDeepSeek } from "./postToDeepSeek.ts";
import { readDeepSeekSearchResponse } from "./readDeepSeekSearchResponse.ts";

const extraAttempts = 1;

export async function askDeepSeek<TAnswer>(
  apiKey: string,
  prompt: string,
  readAnswer: (answer: Record<string, unknown>) => TAnswer,
): Promise<TAnswer> {
  // An unusable answer means invalid JSON, no web search, or fields the reader rejects.
  for (let attempt = 0; ; attempt++) {
    let body: string;
    try {
      body = await postToDeepSeek(apiKey, prompt);
    } catch (error) {
      if (error instanceof DeepSeekTimeoutError && attempt < extraAttempts) continue;
      throw error;
    }
    try {
      return readAnswer(readDeepSeekSearchResponse(body));
    } catch (error) {
      if (attempt < extraAttempts) continue;
      throw error;
    }
  }
}
