// Asks the DeepSeek Fetch API for the content of one web page.
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";
import { getDeepSeekApiKey, getDeepSeekTimeoutMs } from "../EnvVariable/deepSeekConfig.ts";

const fetchUrl = "https://api.deepseek.com/v1/tools/fetch";

/** Returns the page content as Markdown. Throws when the call fails or returns no content. */
export async function postToDeepSeekFetch(url: string): Promise<string> {
  const response = await fetch(fetchUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${getDeepSeekApiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
    signal: AbortSignal.timeout(getDeepSeekTimeoutMs()),
  });
  if (!response.ok) throw new Error(`The DeepSeek fetch returned HTTP ${response.status}.`);
  const body: unknown = await response.json();
  if (!isRecord(body) || typeof body.content !== "string" || !body.content.trim()) {
    throw new Error("The DeepSeek fetch returned no content.");
  }
  return body.content;
}
