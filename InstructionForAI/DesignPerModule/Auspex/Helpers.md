# Helpers (Auspex)

Status: Tested · Design validated by the owner (recorded 2026-12-06) · Workbook ID: AUS-04 · Folder: `backend/Auspex/Helpers/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Internal functions used by Auspex components to prepare and send research prompts. The call function supplies the analysis instructions and validates the reply.

## Load the prompt body

[`loadPromptBody`](../../../backend/Auspex/Helpers/loadPromptBody.ts) takes the required arguments `promptId: string`, `company: Company`, and `expectedAnalysisType: string` and returns the Markdown body as a `Promise<string>`.

The identifier has exactly two segments. The helper checks the sector against [SECTORS](../Shared/ValueList.md) and the [company](../Shared/GlobalType.md#company). It checks that the analysis segment matches the caller's expected type, which must start with a lowercase ASCII letter and contain only lowercase ASCII letters, digits, or hyphens. It then reads the matching file from [Prompts](Prompts.md), verifies both front matter fields, and returns the text after the header. Invalid identifiers, mismatched sectors or headers, and unreadable files produce an error.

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

The request uses `deepseek-flash` with `deepseek_web_search` and text response mode. Each attempt has a 120-second timeout. HTTP 429, HTTP 5xx, and network failures are retried up to twice, with waits of 2 and 5 seconds. Other HTTP failures and timeouts fail immediately. HTTP errors include the status and up to 200 characters of provider error detail.

## Dependencies

- Called by [Call functions](CallFunctions.md) (AUS-01), which reads the clock, supplies answer-format instructions, and validates replies.
- The loader reads [Prompts](Prompts.md) (AUS-03) and uses the sector list in [Value List](../Shared/ValueList.md) (SHR-02). The transport calls the DeepSeek API.

## Verification

- With the same body, company, run time, and format, compare three-day and fourteen-day outputs. Only the day count and the window start change. Both end at `runAt`.
- Verify that the body is preserved, the company, window section, and format appear in the specified order, the window start is exactly `windowDays` days before `runAt`, and a one-day window uses “day.”
- Verify that each blank string, each invalid window, and each invalid `runAt` produces an error before a provider request is made.

The loader and transport were verified offline through the sentiment call. Checks covered both prompts, invalid prompt IDs and headers, DeepSeek request settings, retries, terminal failures, and output validation.

## Open decisions

None for the current helpers.
