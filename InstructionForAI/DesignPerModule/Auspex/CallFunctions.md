# Call functions (Auspex)

Status: In design · Workbook ID: AUS-01 · Proposed folder: `Auspex/CallFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

One call function per AI provider. Each takes one prompt, one company, and one time window, calls the provider's API, verifies the answer, and returns a typed result. The first provider is DeepSeek, with its built-in web search tool turned on so the analysis uses recent articles rather than the model's training data. Market data APIs are out of scope. They belong to Adeptus Financiorum.

## Inputs, outputs, and types

- **Input:** the prompt identifier (`<sector>.<analysisType>`, see [Prompts](Prompts.md)), one company (company type from [GlobalType](../Shared/GlobalType.md)), and `windowDays: number`, the search window in days, for example 3 or 14.
- **Output:** one `SentimentResult` from [GlobalType](../Shared/GlobalType.md) (`Shared/types/AnalysisResultTypes.ts`). Other analysis types will get their own result types when they are agreed.
- On an API error or an invalid answer, the function reports a failure with a reason instead of a result. The global function records it as a `RunFailure` ([GlobalType](../Shared/GlobalType.md)).

## Logic and behavior

1. Load the prompt text for the prompt identifier.
2. Append the time window to the prompt text, for example: "Consider only articles published in the last {windowDays} days."
3. Append the answer-format instructions for the expected output type of the analysis. The function writes them from the result type, for example the JSON fields `sentiment` (one of the five `Sentiment` values) and `sourceCount` for `SentimentResult`. Prompt files never contain answer-format instructions, so the format always matches the check in step 5.
4. Call the provider's API for the company with web search turned on, and ask for a JSON answer.
5. Check the answer: it must be valid JSON, `sentiment` must be one of the five `Sentiment` values, and `sourceCount` must be a whole number of 0 or more.
6. Build the `SentimentResult`. The code fills `companyId`, `sector` and `analysisType` (both from the prompt identifier), `provider`, `analysisDate` (date of the run), and `windowDays`. The answer provides `sentiment` and `sourceCount`.
7. If the API call fails or the answer fails the check, return a failure with a reason. No result is produced for that company.

## Dependencies

- Uses: Prompts (AUS-03), EnvVariable (AUS-05), and GlobalType (SHR-01).
- External: the DeepSeek API and its `deepseek_web_search` tool.

## Verification

Open.

## Open decisions

- The DeepSeek model, and confirmation that web search works together with JSON-formatted answers.
- How `sourceCount` is measured: from the sources the API response cites, or as reported by the model.
- The exact wording of the time window sentence appended to the prompt.
