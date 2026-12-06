# Auspex

Status: In design · Language: TypeScript · Proposed root folder: `Auspex/`

## Purpose

Gathers company analyses by sending prompts to an AI API that searches the web. The module is self-contained: Inquisitor Main calls its public global functions and receives typed results to store in Librarium. Market data such as stock prices and Forex rates belongs to Adeptus Financiorum, not Auspex.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| Call functions | [CallFunctions.md](CallFunctions.md) | `CallFunctions/` | One call function per AI provider, starting with DeepSeek. Take one prompt, one company, and one time window, call the AI API, verify the answer, and return a typed result. | AUS-01 |
| Global functions | [GlobalFunctions.md](GlobalFunctions.md) | `GlobalFunctions/` | Run a call function with a given prompt and time window for each company in a given list. Public entry point of the module. | AUS-02 |
| Prompts | [Prompts.md](Prompts.md) | `Prompts/` | Prompt texts, one Markdown file per industry sector and analysis type. | AUS-03 |
| Helpers | [Helpers.md](Helpers.md) | `Helpers/` | Internal helpers. `buildFinalPrompt` assembles the text sent to the provider. | AUS-04 |
| EnvVariable | [EnvVariable.md](EnvVariable.md) | `EnvVariable/` | Reads and validates `DEEPSEEK_API_KEY` from the backend process environment. | AUS-05 |

## Contract with Inquisitor Main

- **Input** includes a prompt identifier (`<sector>.<analysisType>`), a time window in days (`windowDays`), and a list of [`Company` records](../Shared/GlobalType.md#company).
- **Output:** a `RunResult<SentimentResult>` holding the list of `SentimentResult` and the list of companies that failed. `RunResult`, `RunFailure`, and `SentimentResult` are defined in [GlobalType](../Shared/GlobalType.md) (`Shared/types/RunResultTypes.ts` and `AnalysisResultTypes.ts`) because they cross module boundaries.
- Inquisitor Main's Scripts run each prompt twice, once with a 3-day window and once with a 14-day window, so the sentiment can be compared over time. Auspex runs whatever window it receives.

## Agreed decisions

- **AI provider:** DeepSeek first. The call function uses `deepseek-flash` with its built-in web search tool (`deepseek_web_search`). Each provider gets its own call function that returns the same result type.
- **Analysis definition:** an analysis is defined by an industry sector, an analysis type with its expected output, and a time window. The sector and analysis type select the prompt. The call function passes the time window to [Helpers](Helpers.md) as a relative number of days.
- **Failure handling:** if prompt preparation fails, the API fails, or the answer is invalid, the run skips the company, records the failure, and continues.
- **Market data:** out of scope. Adeptus Financiorum handles it.

## Dependencies

- Uses: GlobalType (SHR-01) from Shared, for the company and result types. Auspex receives the companies to research as input and never reads the company list itself.
- External: the DeepSeek API with its web search tool.

## Open decisions

- How a provider is selected once a second provider exists.
