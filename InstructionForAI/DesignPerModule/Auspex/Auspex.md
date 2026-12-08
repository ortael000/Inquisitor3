# Auspex

Status: In design · Language: TypeScript · Root folder: `backend/Auspex/`

## Purpose

Gathers company analyses by sending prompts to an AI API that searches the web. The Emperor calls Auspex through its public catalog and receives typed results to store in Librarium. Adeptus Financiorum handles market data.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| Call functions | [CallFunctions.md](CallFunctions.md) | `CallFunctions/` | One call function per AI provider, starting with DeepSeek. Take one prompt, one company, and one time window, call the AI API, verify the answer, and return a typed result. | AUS-01 |
| Global functions | [GlobalFunctions.md](GlobalFunctions.md) | `GlobalFunctions/` | Run sentiment analysis for a sector and one or more windows, with up to three company calls at a time. | AUS-02 |
| Prompts | [Prompts.md](Prompts.md) | `Prompts/` | Prompt texts, one Markdown file per industry sector and analysis type. | AUS-03 |
| Helpers | [Helpers.md](Helpers.md) | `Helpers/` | Load and check templates, assemble prompts, and send DeepSeek web-search requests. | AUS-04 |
| EnvVariable | [EnvVariable.md](EnvVariable.md) | `EnvVariable/` | Reads and validates `DEEPSEEK_API_KEY` from the backend process environment. | AUS-05 |
| Exported Functions | [ExportedFunctions.md](ExportedFunctions.md) | Module root (`index.ts`) | Exposes predefined, zero-argument analysis runners to The Emperor. | AUS-06 |

## Public contract

The Emperor imports named, zero-argument runners from [Exported Functions](ExportedFunctions.md). Each runner uses the shared `AnalysisRunner` contract and returns a promise of results for its analysis type.

## Agreed decisions

- **AI provider:** DeepSeek first. The call function uses `deepseek-flash` with its built-in web search tool (`deepseek_web_search`). Each provider gets its own call function that returns the same result type.
- **Analysis definition:** an analysis is defined by an industry sector, an analysis type with its expected output, and a time window. The sector and analysis type select the prompt. The call function passes the window in days and the run time to [Helpers](Helpers.md), which writes the relative window and its exact UTC bounds into the prompt.
- **Prompts:** any prompt file named `<sector>.sentiment.md` for a sector in `SECTORS` can be used without a code change. Prompts name no specific company.
- **Failure handling:** the core call retries temporary provider errors (HTTP 429, 5xx, network failures) up to twice. If a call ultimately fails, the batch waits for its current group to finish and rejects with the company ID, window, and reason.
- **Market data:** out of scope. Adeptus Financiorum handles it.

## Dependencies

- Uses: GlobalType (SHR-01) for company and result types and sentiment ratings. Uses Value List (SHR-02) for sectors, company selection in the sentiment batch, and default sentiment windows.
- External: the DeepSeek API with its web search tool.

## Open decisions

- How a provider is selected once a second provider exists.
