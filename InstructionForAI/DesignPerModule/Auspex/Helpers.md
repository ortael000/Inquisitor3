# Helpers (Auspex)

Status: Tested · Scope: research, prompt, transport, and news helpers; daily news prompt Built (built and tested with mocks, not yet run with the real DeepSeek API) · Workbook ID: AUS-04 · Folder: `backend/Auspex/Helpers/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Internal functions used by Auspex components to run DeepSeek web-search research and read the returned JSON answer. Each analysis call supplies the answer instructions and validates the answer fields.

## Run one DeepSeek research call

[`callDeepSeekResearch`](../../../backend/Auspex/Helpers/callDeepSeekResearch.ts) takes a `DeepSeekResearchInput` with seven required fields.

| Field | Type | Meaning |
| --- | --- | --- |
| `promptId` | `string` | Prompt identifier checked against the company's sector eligibility and expected analysis type. |
| `company` | `Company` | Company to research. |
| `windowDays` | `number` | Positive whole number of days in the search window. |
| `analysisType` | `string` literal | Kind written in the result, such as `company-sentiment-basic`. |
| `promptType` | `string` | Prompt kind named in the identifier and header, such as `sentiment`. |
| `responseFormat` | `string` | Analysis-specific instructions for the answer. |
| `readAssessment` | `(answer: Record<string, unknown>) => TFields` | Validates the JSON object and returns the fields owned by the analysis. It throws for invalid fields. |

It returns `Promise<DeepSeekResearchOutcome>`. A success contains the validator's fields and the helper's `companyId`, `sector`, `analysisType`, `promptId`, `provider`, `model`, `runAt`, and `windowDays`. The output preserves the analysis type literal and the inferred validator fields. A failure contains a `RunFailure` with the company ID and reason.

The helper sends the prompt through `askDeepSeek`, which holds the only retry loop. The helper loads and validates the prompt, reads the API key, and captures the UTC run time as the upper bound of the search window. It builds and sends the prompt, reads the JSON answer after checking that the provider completed a search, and passes the answer to the validator. It returns an error's message on failure, or a fallback naming the analysis type if the thrown value is not an error.

## Load the prompt body

[`loadPromptBody`](../../../backend/Auspex/Helpers/loadPromptBody.ts) takes the required arguments `promptId: string`, `company: Company`, and `expectedAnalysisType: string` and returns `Promise<{ body: string; sector: Sector }>`. It reads `Prompts/SentimentAnalysis/` for `sentiment` and `Prompts/NewsCollection/` for `news`, and fails for any other analysis type. The body excludes the front matter. The research helper copies the validated prompt sector into the result.

The identifier has exactly two segments. The helper checks the sector against [SECTORS](../Shared/ValueList.md) and calls `isCompanyInSector` to check eligibility. It accepts only `sentiment` or `news` as the expected type and checks that the analysis segment matches it. It then reads the matching file from [Prompts](Prompts.md) and verifies both front matter fields. Invalid identifiers, ineligible companies, mismatched headers, and unreadable files produce an error.

## Build the final prompt

[`buildFinalPrompt`](../../../backend/Auspex/Helpers/buildFinalPrompt.ts) assembles the prompt for one company and one research window.

### Inputs, outputs, and types

| Required input | Type | Meaning |
|---|---|---|
| `rawPrompt` | `string` | Nonblank Markdown body from [Prompts](Prompts.md), with the front matter already removed by `loadPromptBody`. |
| `companyName` | `string` | Nonblank company name supplied by the caller. |
| `windowDays` | `number` | Positive whole number of days looking back from `runAt`. |
| `runAt` | `string` | Run time in UTC, in `YYYY-MM-DDTHH:mm:ss.sssZ` format. The caller reads the clock. It is the end of the search window. |
| `responseFormat` | `string` | Nonblank answer-format instructions supplied by the caller for the selected analysis type. It holds no window or date information. |

The return value is the assembled prompt as a `string`.

### Logic and behavior

1. Throw an error identifying the invalid input if any string is blank, `windowDays` is zero, negative, fractional, or non-finite, or `runAt` is not a valid UTC timestamp in the format above.
2. Calculate the window start as `runAt` minus `windowDays` 24-hour days.
3. Keep the original Markdown body and append the target company name, the window section, and the response-format instructions, in that order. Separate the sections with blank lines.
4. The window section holds all time information. For a three-day window it reads: “Use information published within the last 3 days, up to the time of this request.” followed on the next line by “The current UTC time is `<runAt>`. The search window starts at `<start>` and ends at `<runAt>`. Use only developments first made public within these bounds.” Substitute the supplied count and use singular “day” for a one-day window.
5. Return the assembled text. Assembly is deterministic and has no file, clock, or network access.

## Send to DeepSeek

[`postToDeepSeek`](../../../backend/Auspex/Helpers/postToDeepSeek.ts) takes the required arguments `apiKey: string`, `prompt: string`, `webSearch: boolean` and `timeoutMs: number` and returns DeepSeek's raw response body as a `Promise<string>`. It exports the `deepSeekModel` constant so callers can record the model used.

The request uses the model from `DEEPSEEK_MODEL` (default `deepseek-flash`) with `deepseek_web_search` and text response mode. It makes exactly one call and never retries. On failure it throws `DeepSeekRequestError`, whose `retryable` flag is true for a timeout, a network failure, HTTP 429, and HTTP 5xx, and false for other HTTP errors; `retryAfterMs` carries the `Retry-After` header when present. HTTP errors include the status and up to 200 characters of provider error detail.

## Read the DeepSeek search response

[`readDeepSeekSearchResponse`](../../../backend/Auspex/Helpers/readDeepSeekSearchResponse.ts) takes the required raw response body `body: string` from `postToDeepSeek` and returns a `Record<string, unknown>` synchronously. The caller validates the fields for its analysis.

The helper parses the response body and requires its first choice to have finished normally and recorded at least one completed `deepseek_web_search` search action. It reads the nonblank answer text and parses the JSON object between its first opening brace and last closing brace, which allows code fences and surrounding prose. An invalid response body, incomplete choice, missing completed search, blank answer, missing object, or malformed answer JSON throws an error. The helper performs no network or disk access.

## Ask DeepSeek

[`askDeepSeek`](../../../backend/Auspex/Helpers/askDeepSeek.ts) takes `apiKey`, `prompt`, `readAnswer`, and optional `{ webSearch }` (default `true`) and returns the reader's value. With `webSearch: false` the request carries no `tools` field and the answer need not show a completed search (`postToDeepSeek` and `readDeepSeekSearchResponse` take the same option); the daily news call uses it. It sends the prompt and reads the answer. It is the only retry layer: at most 3 calls and 5 minutes in all per call to it. Each call has the timeout from `DEEPSEEK_TIMEOUT_MS` (default 120 seconds), shortened to the time left. A retryable `DeepSeekRequestError` waits 2 then 5 seconds, or the `Retry-After` value (capped at 30 seconds), plus up to 1 second of jitter. An unusable answer is retried at once. Non-retryable errors fail immediately, and the loop stops when the 5-minute limit is reached. The sentiment and news calls both use it.

## News item publication time

[`buildNewsItemPublishedAt(item)`](../../../backend/Auspex/Helpers/buildNewsItemPublishedAt.ts) is pure. It returns the item's `publishedAt` for a `minute` precision, and the earlier of its `collectedAt` and the end of its UTC day (`YYYY-MM-DDT23:59:59.999Z`) for a `day` precision. [`callCompanySentimentNews`](CallFunctions.md) takes the latest of these times, capped at the run time, as `latestPublishedAt`. Tests: [`buildNewsItemPublishedAt.test.ts`](../../../backend/Auspex/Helpers/tests/buildNewsItemPublishedAt.test.ts).

## Daily news prompt

[`buildDailyNewsPrompt(sectorPart, input)`](../../../backend/Auspex/Helpers/buildDailyNewsPrompt.ts) is pure and returns the prompt text, in this order: the common block in code (role, question, what to keep, source weighting, method; it names the company and the UTC day), the sector part (the body of the [sector prompt file](Prompts.md#daily-news-prompts)), the score scale (-2 to 2) and the JSON answer format (`score`, `rationale`, with the rationale written in English whatever the language of the articles), then the data: `Target company`, the UTC day, and each article as a block (source type, title, source, publication time, URL, then its full text, or its English summary when no full text is stored). A text longer than `MAX_ARTICLE_CHARS` (20,000) is cut and marked `[truncated]`. It throws for a blank sector part or company name, a day that is not a real `YYYY-MM-DD` date, or no articles. [`loadPromptBody`](#load-the-prompt-body) also accepts the analysis type `dailynews` (folder `DailyNewsSentiment/`).

## News helpers

The helpers used only by news collection (prompt, item reading and cleaning, full-text download and validation, URL safety) are in [News helpers](NewsHelpers.md).

## Dependencies

- Called by [Call functions](CallFunctions.md) (AUS-01), which supplies the answer format and validates the analysis fields.
- The research helper reads the clock and calls [EnvVariable](EnvVariable.md) (AUS-05) for the API key. It uses Shared company and failure types (SHR-01).
- The loader reads [Prompts](Prompts.md) (AUS-03) and uses the sector list in [Value List](../Shared/ValueList.md) (SHR-02). The transport calls the DeepSeek API.

## Verification

- With the same body, company, run time, and format, compare three-day and fourteen-day outputs. Only the day count and the window start change. Both end at `runAt`.
- Verify that the body is preserved, the company, window section, and format appear in the specified order, the window start is exactly `windowDays` days before `runAt`, and a one-day window uses “day.”
- Verify that each blank string, each invalid window, and each invalid `runAt` produces an error before a provider request is made.
- Verify that the response reader accepts plain and fenced JSON objects with arbitrary analysis fields, and rejects invalid response bodies, incomplete choices, missing completed search actions, blank answers, and invalid answer JSON.

Through the sentiment call, verify the loader with valid and invalid prompt IDs and headers, and the transport with its request settings; verify `askDeepSeek` with its retries, terminal failures, and time limit.

## Open decisions

None for the current helpers.
