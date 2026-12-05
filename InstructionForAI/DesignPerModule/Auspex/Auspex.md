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
| EnvVariable | [EnvVariable.md](EnvVariable.md) | `EnvVariable/` | Loads and checks configuration such as the DeepSeek API key. Values live in an uncommitted `.env` file. | AUS-05 |

## Contract with Inquisitor Main

- **Input:** a prompt identifier (`<sector>.<analysisType>`), a time window in days (`windowDays`), and a list of companies using the company type from GlobalType.
- **Output:** a `RunResult<SentimentResult>` holding the list of `SentimentResult` and the list of companies that failed. `RunResult`, `RunFailure`, and `SentimentResult` are defined in [GlobalType](../Shared/GlobalType.md) (`Shared/types/RunResultTypes.ts` and `AnalysisResultTypes.ts`) because they cross module boundaries.
- Inquisitor Main's Scripts run each prompt twice, once with a 3-day window and once with a 14-day window, so the sentiment can be compared over time. Auspex runs whatever window it receives.

## Agreed decisions

- **AI provider:** DeepSeek first, with its built-in web search tool (`deepseek_web_search`) turned on, because the model's own knowledge is months old. Each provider gets its own call function that returns the same result type.
- **Analysis definition:** an analysis is defined by an industry sector, an analysis type with its expected output, and a time window. The sector and analysis type select the prompt. The time window is an input of the call function, which appends it to the prompt text.
- **Failure handling:** an API error or an invalid answer is not counted. The company is skipped, no result is stored for it, the run continues, and the company is reported in the run's failures.
- **Market data:** out of scope. Adeptus Financiorum handles it.

## Dependencies

- Uses: GlobalType (SHR-01) from Shared, for the company and result types. Auspex receives the companies to research as input and never reads the company list itself.
- External: the DeepSeek API with its web search tool.

## Open decisions

1. The DeepSeek model to use, and confirmation in the current DeepSeek API docs that its web search tool works together with JSON-formatted answers.
2. How `sourceCount` is measured: counted from the sources the API response cites, or as reported by the model.
3. How a provider is selected once a second provider exists.
