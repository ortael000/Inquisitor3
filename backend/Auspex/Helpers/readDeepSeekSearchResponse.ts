// Reads the JSON answer from a completed DeepSeek web-search response.
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";

function parseJson(text: string, reason: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(reason);
  }
}

// With requireSearch false (a prompt sent without the web-search tool), no completed search is needed.
export function readDeepSeekSearchResponse(body: string, requireSearch = true): Record<string, unknown> {
  const response = parseJson(body, "DeepSeek returned an invalid response body.");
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
  if (requireSearch && !searched) throw new Error("DeepSeek did not complete a web search.");
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("DeepSeek returned an empty assessment.");
  }

  // Ignore code fences or text around the object; callers validate the fields separately.
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end < start) throw new Error("DeepSeek did not return an assessment object.");
  const assessment = parseJson(content.slice(start, end + 1), "DeepSeek returned invalid assessment JSON.");
  if (!isRecord(assessment)) throw new Error("DeepSeek did not return an assessment object.");
  return assessment;
}
