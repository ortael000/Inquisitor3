# Helpers (Auspex)

Status: Built · Workbook ID: AUS-04 · Folder: `Auspex/Helpers/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Internal functions used by Auspex components. The first helper, [`buildFinalPrompt`](../../../Auspex/Helpers/buildFinalPrompt.ts), assembles the prompt for one company and one research window.

## Inputs, outputs, and types

| Required input | Type | Meaning |
|---|---|---|
| `rawPrompt` | `string` | Nonblank Markdown body from [Prompts](Prompts.md), with the front matter already removed by the caller. |
| `companyName` | `string` | Nonblank company name supplied by the caller. |
| `windowDays` | `number` | Positive whole number of days looking back from the time of the request. |
| `responseFormat` | `string` | Nonblank response-format instructions supplied by the caller for the selected analysis type. |

The return value is the assembled prompt as a `string`.

## Logic and behavior

1. Throw an error identifying the invalid input if any string is blank or `windowDays` is zero, negative, fractional, or non-finite.
2. Keep the original Markdown body and append the target company name, the relative time-window instruction, and the response-format instructions, in that order. Separate the sections with blank lines.
3. Use “Use information published within the last 3 days, up to the time of this request.” for a three-day window. Substitute the supplied count and use singular “day” for a one-day window.
4. Return the assembled text. Assembly is deterministic and has no file, clock, or network access.

## Dependencies

- Called by [Call functions](CallFunctions.md) (AUS-01). The caller loads the prompt, supplies the name, window, and format, and handles sending and response validation.

## Verification

- With the same body, company, and format, compare three-day and fourteen-day outputs. Only the day count changes, and both prompts include information up to the time of the request.
- Verify that the body is preserved, the company and format appear in the specified order, and a one-day window uses “day.”
- Verify that each blank string and each invalid window produces an error before a provider request is made.

## Open decisions

None for `buildFinalPrompt`.
