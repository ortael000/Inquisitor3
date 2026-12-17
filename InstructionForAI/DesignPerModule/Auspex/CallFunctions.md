# Call functions (Auspex)

Status: Tested · Design validated by the owner (recorded 2026-12-06) · Workbook ID: AUS-01 · Folder: `backend/Auspex/CallFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Each analysis call takes one prompt, one company, and one time window and returns a typed outcome. The DeepSeek sentiment call supplies its answer format and validator to the reusable DeepSeek research helper. Market data APIs belong to Adeptus Financiorum.

## Inputs, outputs, and types

- [`callDeepSeekSentiment`](../../../backend/Auspex/CallFunctions/callDeepSeekSentiment.ts) takes `promptId: string`, one [`Company`](../Shared/GlobalType.md#company), and `windowDays: number`, a positive whole number. `promptId` has the form `<sector>.sentiment`, where `<sector>` is a value of `SECTORS` ([Value List](../Shared/ValueList.md)). Any [prompt](Prompts.md) file in `backend/Auspex/Prompts/SentimentAnalysis/` that follows this naming works without a code change.
- Returns `Promise<SentimentCallOutcome>`. The outcome is `{ ok: true; result: SentimentResult }` or `{ ok: false; failure: RunFailure }`. Both shared result types are defined in [GlobalType](../Shared/GlobalType.md).

## Logic and behavior

1. Supply `sentiment` as the expected analysis type and ask for JSON with `sentiment`, `sourceCount`, and `rationale`. Ask for the date and year of each key development in the rationale.
2. Pass `readSentimentAssessment` to validate the extracted JSON. It requires an allowed rating, a nonnegative whole-number source count, and a nonblank rationale. The model counts distinct original sources that materially informed the rating. Zero qualifying sources requires a neutral rating.
3. Return the outcome from [`callDeepSeekResearch`](Helpers.md#run-one-deepseek-research-call), which owns the provider workflow, adds metadata, and reports a company-specific reason on failure.

## News call

[`callDeepSeekNews`](../../../backend/Auspex/CallFunctions/callDeepSeekNews.ts) takes `promptId: string` (`<sector>.news`), one [`Company`](../Shared/GlobalType.md#company), `dateFrom: string`, and `dateTo: string` (`YYYY-MM-DD`, both included). It returns `{ ok: true; items: RawNewsItem[]; rejectedTypeCount: number; runAt: string }` or `{ ok: false; failure: RunFailure }`.

It loads the [prompt](Prompts.md), appends the [response format](NewsPromptWriting.md#runtime-response-format), asks DeepSeek through [`askDeepSeek`](Helpers.md#news-helpers), and adds the queried company to the `companyIds` of every item. The format asks for a publication time with its zone, or the date alone, and `readNewsItems` converts it to UTC. Status: Tested 2026-12-16 with fake answers and one live run.

## Dependencies

- Calls [Helpers](Helpers.md) (AUS-04) for the DeepSeek research workflow.
- Uses [Prompts](Prompts.md) (AUS-03) for the identifier convention and [GlobalType](../Shared/GlobalType.md) (SHR-01) for company and result types.

## Verification

The hardware and Nasdaq IT mock runs confirmed that dual members use each requested sector's prompt and result metadata. The loader also rejected the hardware prompt for an ineligible company.

- Verify that a valid provider response produces a complete `SentimentResult` with its rationale and call metadata.
- For each default search window, verify that the request carries the exact UTC bounds and that `runAt` matches the upper bound.
- Verify that an unknown sector, a non-`sentiment` analysis type, an identifier with extra parts, a missing prompt file, a mismatched front matter, and a company from another sector each produce a per-company failure before any network request.
- Verify that HTTP 429, a 5xx status, and a network failure are retried at most twice with the agreed waits, that a later success is accepted, and that HTTP 400, 401, 402, and a timeout are not retried. Verify that an HTTP failure reason includes DeepSeek's error message.
- Verify that an answer wrapped in Markdown code fences, or preceded or followed by a sentence, is accepted, and that an answer with no JSON object fails.
- Verify that missing, empty, whitespace-only, and non-string rationales produce a failure for the company call.
- Check a sample provider run for an evidence-based rationale of two or three sentences. Include a completed search with no qualifying evidence and verify that it returns neutral sentiment, zero sources, and explanatory text.

Strict TypeScript checking and offline fixtures passed after the extraction. The fixtures covered both current prompts, exact UTC windows, request settings, invalid prompt input and headers, retries, terminal failures, and reply validation. Earlier live NVIDIA runs completed searches and returned parseable assessments for both windows. The extraction was verified offline.

## Open decisions

None for the first call function.
