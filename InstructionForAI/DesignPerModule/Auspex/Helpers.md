# Helpers (Auspex)

Status: Tested · Design validated by the owner (recorded 2026-12-06) · Workbook ID: AUS-04 · Folder: `backend/Auspex/Helpers/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Internal functions used by Auspex components to run DeepSeek web-search research and read the returned JSON answer. Each analysis call supplies the answer instructions and validates the answer fields.

## Run one DeepSeek research call

[`callDeepSeekResearch`](../../../backend/Auspex/Helpers/callDeepSeekResearch.ts) takes a `DeepSeekResearchInput` with six required fields.

| Field | Type | Meaning |
| --- | --- | --- |
| `promptId` | `string` | Prompt identifier checked against the company's sector eligibility and expected analysis type. |
| `company` | `Company` | Company to research. |
| `windowDays` | `number` | Positive whole number of days in the search window. |
| `analysisType` | `string` literal | Expected analysis type, such as `sentiment`. |
| `responseFormat` | `string` | Analysis-specific instructions for the answer. |
| `readAssessment` | `(answer: Record<string, unknown>) => TFields` | Validates the JSON object and returns the fields owned by the analysis. It throws for invalid fields. |

It returns `Promise<DeepSeekResearchOutcome>`. A success contains the validator's fields and the helper's `companyId`, `sector`, `analysisType`, `promptId`, `provider`, `model`, `runAt`, and `windowDays`. The output preserves the analysis type literal and the inferred validator fields. A failure contains a `RunFailure` with the company ID and reason.

The helper sends the prompt through `askDeepSeek`, which holds the single extra attempt. The helper loads and validates the prompt, reads the API key, and captures the UTC run time as the upper bound of the search window. It builds and sends the prompt, reads the JSON answer after checking that the provider completed a search, and passes the answer to the validator. It returns an error's message on failure, or a fallback naming the analysis type if the thrown value is not an error.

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

[`postToDeepSeek`](../../../backend/Auspex/Helpers/postToDeepSeek.ts) takes the required arguments `apiKey: string` and `prompt: string` and returns DeepSeek's raw response body as a `Promise<string>`. It exports the `deepSeekModel` constant so callers can record the model used.

The request uses the model from `DEEPSEEK_MODEL` (default `deepseek-flash`) with `deepseek_web_search` and text response mode. Each attempt has a timeout from `DEEPSEEK_TIMEOUT_MS` (default 120 seconds). HTTP 429, HTTP 5xx, and network failures are retried up to twice, with waits of 2 and 5 seconds, or the `Retry-After` value (capped at 30 seconds) when present, plus up to 1 second of jitter. Other HTTP failures fail immediately, and a timeout throws `DeepSeekTimeoutError`. `askDeepSeek` makes one extra attempt after a timeout or an invalid model answer (bad JSON, no web search, invalid fields). HTTP errors include the status and up to 200 characters of provider error detail.

## Read the DeepSeek search response

[`readDeepSeekSearchResponse`](../../../backend/Auspex/Helpers/readDeepSeekSearchResponse.ts) takes the required raw response body `body: string` from `postToDeepSeek` and returns a `Record<string, unknown>` synchronously. The caller validates the fields for its analysis.

The helper parses the response body and requires its first choice to have finished normally and recorded at least one completed `deepseek_web_search` search action. It reads the nonblank answer text and parses the JSON object between its first opening brace and last closing brace, which allows code fences and surrounding prose. An invalid response body, incomplete choice, missing completed search, blank answer, missing object, or malformed answer JSON throws an error. The helper performs no network or disk access.

## News helpers

Status: Tested 2026-12-16. Each helper has a `.test.ts` file next to it.

| Helper | Input and output | Behavior |
| --- | --- | --- |
| `askDeepSeek` | `apiKey`, `prompt`, `readAnswer` → the reader's value | Sends the prompt and reads the answer, with one extra attempt after a timeout or an unusable answer. Used by the sentiment and news calls. |
| `buildNewsPrompt` | body, company name, `dateFrom`, `dateTo`, response format → `string` | Same layout as `buildFinalPrompt`, with inclusive dates. Rejects blank text, impossible dates, and a start after the end. |
| `readNewsItems` | answer object → `{ items: RawNewsItem[]; rejectedTypeCount }` | Throws when `items` is not a list. Drops and counts invalid items. Removes unknown company IDs and keeps the item. |
| `readPublishedAt` | value, `now` → `{ publishedAt; publishedPrecision }` or `undefined` | Accepts `YYYY-MM-DD`, or a date and time with `Z` or an offset from -14:00 to +14:00, and converts to UTC. A date alone is placed at 12:00 UTC with precision `day`. Rejects impossible dates, a time without a zone, and more than 24 hours ahead. |
| `readPublishedMeta` | page document, `now` → `PublishedAt` or `null` | Reads the `article:published_time` meta tag, then `datePublished` in JSON-LD (one object, a list, or `@graph`), with the rules of `readPublishedAt`. Never throws. |
| `cleanNewsItems` | items, `dateFrom`, `dateTo` → `{ items: CleanNewsItem[]; rejectedDateCount; rejectedUrlCount; duplicateCount }` | Drops items whose UTC day is outside the range and non-`http(s)` URLs, removes `utm_*` parameters and `#fragment`, and merges the companies of duplicates. |
| `fetchFullText` | `url`, `{ title; summaryEn; language }` → `{ fullText; fetchStatus; fetchError; published?; lowOverlap? }` | Never throws. See below. |
| `validateFullText` | `text`, `{ title; summaryEn; language }` → `{ text; rejectReason; flagged; overlap }` | Fixed rules, no AI and no network. See below. |
| `isSafeUrl` | `url` → `Promise<boolean>` | Accepts only `http` and `https` without credentials, whose host resolves to public addresses only. Refuses loopback, private, link-local, CGNAT, multicast, and reserved ranges in IPv4 and IPv6. Rejects (throws) when the name cannot be resolved. |
| `postToDeepSeekFetch` | `url` → page content as Markdown | Calls `POST https://api.deepseek.com/v1/tools/fetch`. |

`fetchFullText` first requests the page directly (15 seconds, browser User-Agent, HTML only, the page's character set) and extracts the article with Readability. Text under 500 characters counts as a failure. HTTP 401 and 402 give `paywall`, 403 and 429 `blocked`, 404 and 410 `not_found`, anything else `error`. Except for `not_found`, it then tries the DeepSeek fetch, which also needs at least 500 characters and gives `deepseek_fetch`. Each text must then pass `validateFullText`; a rejected direct text sends the page to the DeepSeek fetch and, if that fails too, gives `error` with `fetchError` `invalid text: <reason>`. If both requests fail, the direct status and message are kept. The stored text is cut at 50,000 characters.

[`validateFullText`](../../../backend/Auspex/Helpers/validateFullText.ts) applies three rules, with the thresholds as named constants in the file:

1. Short lines (under 80 characters) that open the text are removed up to the last one that names a banner or menu (cookies, sign in, skip to content, advertisement, and similar).
2. Under 800 characters, the text is rejected: `banner without content` if rule 1 removed something, otherwise `too short without title` unless the normalised title appears in the text.
3. When less than 25% of the summary's words of 4 letters or more (common words excluded) appear in the text, it is `flagged` and kept. This rule applies only when the item's `language` is English: the summary is in English, so another language is never flagged.

`lowOverlap` is the share of words found, returned only for a flagged text.

After a direct download, `fetchFullText` also returns the page's own date in `published` when it declares a valid one. The date is also kept when the direct text is rejected. Failed or blocked pages give none.

Before every download `fetchFullText` calls `isSafeUrl`. It follows redirects itself, at most 5, and checks each new address. A refused address is not downloaded and not sent to the DeepSeek fetch: the item is kept with `fetchStatus` `blocked` and `fetchError` `unsafe url`. A host name that cannot be resolved is not a refusal: the error is handled like any failed direct request, and the DeepSeek fetch is still tried.

Limits: a video page or a site with a heavy footer can give menu text along with the article. The name is resolved again by the download, so a server that changes its answer between the two (DNS rebinding) is not covered.

## Dependencies

- Called by [Call functions](CallFunctions.md) (AUS-01), which supplies the answer format and validates the analysis fields.
- The research helper reads the clock and calls [EnvVariable](EnvVariable.md) (AUS-05) for the API key. It uses Shared company and failure types (SHR-01).
- The loader reads [Prompts](Prompts.md) (AUS-03) and uses the sector list in [Value List](../Shared/ValueList.md) (SHR-02). The transport calls the DeepSeek API.

## Verification

- With the same body, company, run time, and format, compare three-day and fourteen-day outputs. Only the day count and the window start change. Both end at `runAt`.
- Verify that the body is preserved, the company, window section, and format appear in the specified order, the window start is exactly `windowDays` days before `runAt`, and a one-day window uses “day.”
- Verify that each blank string, each invalid window, and each invalid `runAt` produces an error before a provider request is made.
- Verify that the response reader accepts plain and fenced JSON objects with arbitrary analysis fields, and rejects invalid response bodies, incomplete choices, missing completed search actions, blank answers, and invalid answer JSON.

The loader and transport were verified offline through the sentiment call. Checks covered both prompts, invalid prompt IDs and headers, DeepSeek request settings, retries, terminal failures, and output validation.

The response reader passed strict TypeScript checking and offline fixtures for plain and fenced JSON with earnings fields, invalid response bodies, incomplete choices, unfinished search actions, blank answers, missing objects, and malformed JSON. The mocked sentiment call preserved its success result and failure reasons, including the neutral rating rule for zero sources.

The research helper passed strict TypeScript checking and offline fixtures for both sentiment sectors, exact UTC windows, prompt mismatches, provider and validation failures, and a mock earnings prompt with its own response instructions and validator.

## Open decisions

None for the current helpers.
