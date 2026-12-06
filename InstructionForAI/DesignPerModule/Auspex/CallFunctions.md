# Call functions (Auspex)

Status: Built · Design validated by the owner (recorded 2026-12-06) · Workbook ID: AUS-01 · Folder: `backend/Auspex/CallFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

One call function per AI provider. Each takes one prompt, one company, and one time window, calls the provider's API, verifies the answer, and returns a typed result. The first provider is DeepSeek, with its built-in web search tool turned on so the analysis uses recent articles rather than the model's training data. Market data APIs are out of scope. They belong to Adeptus Financiorum.

## Inputs, outputs, and types

- [`callDeepSeekSentiment`](../../../backend/Auspex/CallFunctions/callDeepSeekSentiment.ts) takes `promptId: string`, one [`Company`](../Shared/GlobalType.md#company), and `windowDays: number`, a positive whole number. `promptId` has the form `<sector>.sentiment`, where `<sector>` is a value of `SECTORS` ([Value List](../Shared/ValueList.md)). Any [prompt](Prompts.md) file in `backend/Auspex/Prompts/` that follows this naming works without a code change.
- Returns `Promise<SentimentCallOutcome>`. The outcome is `{ ok: true; result: SentimentResult }` or `{ ok: false; failure: RunFailure }`. Both shared result types are defined in [GlobalType](../Shared/GlobalType.md).

## Logic and behavior

1. Check that `promptId` names a known sector and the `sentiment` analysis type, and that the company's sector equals the prompt's sector. Load `backend/Auspex/Prompts/<promptId>.md`, check that its front matter matches the identifier, and read the API key from the process environment. Because the identifier is checked against `SECTORS` first, it cannot point to a file outside `Prompts/`.
2. Capture `runAt` in UTC. Call [`buildFinalPrompt`](Helpers.md) with the Markdown body, company name, window, `runAt`, and the answer-format instructions, which ask for JSON containing `sentiment`, `sourceCount`, and `rationale` and for the date and year of each key development in the rationale. The helper writes the relative window and its exact UTC bounds.
3. Send one request to DeepSeek Chat Completions. Use `deepseek-flash`, enable `deepseek_web_search`, and apply a 120-second timeout to each attempt. The endpoint requires text mode with web search enabled. The prompt requests JSON and Auspex validates the returned text. Retry up to two more times, after 2 seconds and then 5 seconds, when DeepSeek returns HTTP 429 or a 5xx status or the network request fails. Do not retry other HTTP errors, such as 400, 401, or 402, or a timeout, because the provider may already have done the paid research. For an HTTP error, the failure reason gives the status and up to 200 characters of DeepSeek's error message, for example `DeepSeek returned HTTP 402: Insufficient Balance.`
4. Require a completed response that records at least one completed web search. Take the text from the first `{` to the last `}` of the final answer, which ignores code fences or a sentence around the object, and fail if there is none. Check that this text is a JSON object with an allowed sentiment, a nonnegative whole-number source count, and a nonblank rationale. The model counts the distinct original sources that materially informed the rating. A completed search with zero qualifying sources must return neutral sentiment and explain the lack of qualifying evidence.
5. Return the validated assessment with `companyId`, `sector` (the company's sector), `analysisType`, `promptId`, `provider`, `model` (the model sent in the request), `runAt`, and `windowDays` supplied by Auspex. Return a company-specific reason for any failure.

## Dependencies

- Calls [Helpers](Helpers.md) (AUS-04) to assemble the prompt.
- Uses: Prompts (AUS-03), EnvVariable (AUS-05), GlobalType (SHR-01), and Value List (SHR-02), whose `SECTORS` list checks the prompt identifier.
- External: the DeepSeek API and its `deepseek_web_search` tool.

## Verification

- Verify that a valid provider response produces a complete `SentimentResult` with its rationale and call metadata.
- For both search windows, verify that the request carries the exact UTC bounds and that `runAt` matches the upper bound.
- Verify that an unknown sector, a non-`sentiment` analysis type, an identifier with extra parts, a missing prompt file, a mismatched front matter, and a company from another sector each produce a per-company failure before any network request.
- Verify that HTTP 429, a 5xx status, and a network failure are retried at most twice with the agreed waits, that a later success is accepted, and that HTTP 400, 401, 402, and a timeout are not retried. Verify that an HTTP failure reason includes DeepSeek's error message.
- Verify that an answer wrapped in Markdown code fences, or preceded or followed by a sentence, is accepted, and that an answer with no JSON object fails.
- Verify that missing, empty, whitespace-only, and non-string rationales produce a per-company failure and that the batch continues.
- Check a sample provider run for an evidence-based rationale of two or three sentences. Include a completed search with no qualifying evidence and verify that it returns neutral sentiment, zero sources, and explanatory text.

Strict TypeScript checking and offline fixtures passed. In live NVIDIA runs, both windows completed web searches and returned parseable assessments after explicit UTC bounds were added. The principal dated events were spot-checked. The model still owns the source count and attribution, and the adapter validates the response format and search completion. These runs predate identifier-based prompt loading, tolerant JSON extraction, retries, and detailed HTTP error reasons, which have not yet been type-checked or run.

## Open decisions

None for the first call function.
