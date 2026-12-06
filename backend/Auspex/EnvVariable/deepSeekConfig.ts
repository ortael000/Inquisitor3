// Reads the DeepSeek API key from the process environment.
import { env } from "node:process";

export function getDeepSeekApiKey(): string {
  const apiKey = env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) throw new Error("DEEPSEEK_API_KEY is missing or blank.");
  return apiKey;
}
