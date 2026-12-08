# Call functions (Auspex)

Status: Tested · Design validated by the owner (recorded 2026-12-06) · Workbook ID: AUS-01 · Folder: `backend/Auspex/CallFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

One call function per AI provider. Each takes one prompt, one company, and one time window, calls the provider's API, verifies the answer, and returns a typed result. The first provider is DeepSeek, with its built-in web search tool turned on so the analysis uses recent articles rather than the model's training data. Market data APIs are out of scope. They belong to Adeptus Financiorum.

## Inputs, outputs, and types

- [`callDeepSeekSentiment`](../../../backend/Auspex/CallFunctions/callDeepSeekSentiment.ts) takes `promptId: string`, one [`Company`](../Shared/GlobalType.md#company), and `windowDays: number`, a positive whole number. `promptId` has the form `<sector>.sentiment`, where `<sector>` is a value of `SECTORS` ([Value List](../Shared/ValueList.md)). Any [prompt](Prompts.md) file in `backend/Auspex/Prompts/` that follows this naming works without a code change.
- Returns `Promise<SentimentCallOutcome>`. The outcome is `{ ok: true; result: SentimentResult }` or `{ ok: false; failure: RunFailure }`. Both shared result types are defined in [GlobalType](../Shared/GlobalType.md).

## Logic and behavior

1. Load and validate the Markdown body with [`loadPromptBody`](Helpers.md#load-the-prompt-body), using `sentiment` as the expected analysis type. Then read the API key from the process environment.
2. Capture `runAt` in UTC. Call [`buildFinalPrompt`](Helpers.md) with the Markdown body, company name, window, `runAt`, and the answer-format instructions, which ask for JSON containing `sentiment`, `sourceCount`, and `rationale` and for the date and year of each key development in the rationale. The helper writes the relative window and its exact UTC bounds.
3. Send the final prompt through [`postToDeepSeek`](Helpers.md#send-to-deepseek). The helper owns request settings, timeouts, retries, and HTTP error messages.
4. Require a completed response that records at least one completed web search. Take the text from the first `{` to the last `}` of the final answer, which ignores code fences or a sentence around the object, and fail if there is none. Check that this text is a JSON object with an allowed sentiment, a nonnegative whole-number source count, and a nonblank rationale. The model counts the distinct original sources that materially informed the rating. A completed search with zero qualifying sources must return neutral sentiment and explain the lack of qualifying evidence.
5. Return the validated assessment with `companyId`, `sector` (the company's sector), `analysisType`, `promptId`, `provider`, `model` (the model sent in the request), `runAt`, and `windowDays` supplied by Auspex. Return a company-specific reason for any failure.

## Dependencies

- Calls [Helpers](Helpers.md) (AUS-04) to load, assemble, and send the prompt.
- Uses [Prompts](Prompts.md) (AUS-03) for the identifier convention, [EnvVariable](EnvVariable.md) (AUS-05) for the API key, and [GlobalType](../Shared/GlobalType.md) (SHR-01) for company and result types.

## Verification

- Verify that a valid provider response produces a complete `SentimentResult` with its rationale and call metadata.
- For both search windows, verify that the request carries the exact UTC bounds and that `runAt` matches the upper bound.
- Verify that an unknown sector, a non-`sentiment` analysis type, an identifier with extra parts, a missing prompt file, a mismatched front matter, and a company from another sector each produce a per-company failure before any network request.
- Verify that HTTP 429, a 5xx status, and a network failure are retried at most twice with the agreed waits, that a later success is accepted, and that HTTP 400, 401, 402, and a timeout are not retried. Verify that an HTTP failure reason includes DeepSeek's error message.
- Verify that an answer wrapped in Markdown code fences, or preceded or followed by a sentence, is accepted, and that an answer with no JSON object fails.
- Verify that missing, empty, whitespace-only, and non-string rationales produce a failure for the company call.
- Check a sample provider run for an evidence-based rationale of two or three sentences. Include a completed search with no qualifying evidence and verify that it returns neutral sentiment, zero sources, and explanatory text.

Strict TypeScript checking and offline fixtures passed after the extraction. The fixtures covered both current prompts, exact UTC windows, request settings, invalid prompt input and headers, retries, terminal failures, and reply validation. Earlier live NVIDIA runs completed searches and returned parseable assessments for both windows. The extraction was verified offline.

## Open decisions

None for the first call function.
