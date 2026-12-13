// Reads the DeepSeek API key and run settings from the process environment.
import { env } from "node:process";

export function getDeepSeekApiKey(): string {
  const apiKey = env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) throw new Error("DEEPSEEK_API_KEY is missing or blank.");
  return apiKey;
}

// Returns the model name from DEEPSEEK_MODEL, or the default when unset or blank.
export function getDeepSeekModel(): string {
  return env.DEEPSEEK_MODEL?.trim() || "deepseek-flash";
}

function readPositiveInteger(name: string, fallback: number): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive whole number.`);
  }
  return value;
}

// Returns the per-request timeout in milliseconds from DEEPSEEK_TIMEOUT_MS (default 120000).
export function getDeepSeekTimeoutMs(): number {
  return readPositiveInteger("DEEPSEEK_TIMEOUT_MS", 120_000);
}

// Returns how many companies run in parallel from DEEPSEEK_GROUP_SIZE (default 5).
export function getDeepSeekGroupSize(): number {
  return readPositiveInteger("DEEPSEEK_GROUP_SIZE", 5);
}
