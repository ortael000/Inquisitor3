# Call functions (Auspex)

Status: Built · Workbook ID: AUS-01 · Folder: `Auspex/CallFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

One call function per AI provider. Each takes one prompt, one company, and one time window, calls the provider's API, verifies the answer, and returns a typed result. The first provider is DeepSeek, with its built-in web search tool turned on so the analysis uses recent articles rather than the model's training data. Market data APIs are out of scope. They belong to Adeptus Financiorum.

## Inputs, outputs, and types

- [`callDeepSeekSentiment`](../../../Auspex/CallFunctions/callDeepSeekSentiment.ts) takes `promptId: string`, one [`Company`](../Shared/GlobalType.md#company), and `windowDays: number`, a positive whole number. The first registered [prompt](Prompts.md) is `nasdaq-ai.sentiment`.
- Returns `Promise<SentimentCallOutcome>`. The outcome is `{ ok: true; result: SentimentResult }` or `{ ok: false; failure: RunFailure }`. Both shared result types are defined in [GlobalType](../Shared/GlobalType.md).

## Logic and behavior

1. Resolve the registered prompt, check that its front matter matches the identifier and company sector, and read the API key from the process environment.
2. Capture `runAt` in UTC and calculate the start of the window in 24-hour days. Call [`buildFinalPrompt`](Helpers.md) with the Markdown body, company name, window, exact UTC bounds, and instructions to return JSON containing `sentiment`, `sourceCount`, and `rationale`. Ask the model to include the date and year of each key development.
3. Send one request to DeepSeek Chat Completions. Use `deepseek-flash`, enable `deepseek_web_search`, and apply a 120-second timeout. The endpoint requires text mode with web search enabled. The prompt requests JSON and Auspex validates the returned text.
4. Require a completed response that records at least one completed web search. Check that the final answer is a JSON object with an allowed sentiment, a nonnegative whole-number source count, and a nonblank rationale. The model counts the distinct original sources that materially informed the rating. A completed search with zero qualifying sources must return neutral sentiment and explain the lack of qualifying evidence.
5. Return the validated assessment with `companyId`, `sector`, `analysisType`, `provider`, `runAt`, and `windowDays` supplied by Auspex. Return a company-specific reason for any failure.

## Dependencies

- Calls [Helpers](Helpers.md) (AUS-04) to assemble the prompt.
- Uses: Prompts (AUS-03), EnvVariable (AUS-05), and GlobalType (SHR-01).
- External: the DeepSeek API and its `deepseek_web_search` tool.

## Verification

- Verify that a valid provider response produces a complete `SentimentResult` with its rationale and call metadata.
- For both search windows, verify that the request carries the exact UTC bounds and that `runAt` matches the upper bound.
- Verify that missing, empty, whitespace-only, and non-string rationales produce a per-company failure and that the batch continues.
- Check a sample provider run for an evidence-based rationale of two or three sentences. Include a completed search with no qualifying evidence and verify that it returns neutral sentiment, zero sources, and explanatory text.

Strict TypeScript checking and offline fixtures passed. In live NVIDIA runs, both windows completed web searches and returned parseable assessments after explicit UTC bounds were added. The principal dated events were spot-checked. The model still owns the source count and attribution, and the adapter validates the response format and search completion.

## Open decisions

None for the first call function.
