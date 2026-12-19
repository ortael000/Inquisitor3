# Auspex

Status: In design · Language: TypeScript · Root folder: `backend/Auspex/`

## Purpose

Gathers company analyses by sending prompts to an AI API that searches the web. The Emperor calls Auspex through its public catalog and receives typed results to store in Librarium. Adeptus Financiorum handles market data.

## Components

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| Call functions | [CallFunctions.md](CallFunctions.md) | `CallFunctions/` | Define the answer format of each call. The DeepSeek sentiment call returns a result for one company and window, and the news call returns the items for one company and date range. | AUS-01 |
| Global functions | [GlobalFunctions.md](GlobalFunctions.md) | `GlobalFunctions/` | Run sentiment analysis for a sector and its windows, and news collection for a list of companies, 5 companies at a time by default (`DEEPSEEK_GROUP_SIZE`). | AUS-02 |
| Prompts | [Prompts.md](Prompts.md) | `Prompts/` | Prompt texts, one Markdown file per industry sector and analysis type. | AUS-03 |
| Helpers | [Helpers.md](Helpers.md), news part in [NewsHelpers.md](NewsHelpers.md) | `Helpers/` | Run DeepSeek web-search analyses with a supplied answer format and validator, using helpers to prepare prompts, send requests, and read replies. | AUS-04 |
| EnvVariable | [EnvVariable.md](EnvVariable.md) | `EnvVariable/` | Reads and validates `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL`, `DEEPSEEK_TIMEOUT_MS`, and `DEEPSEEK_GROUP_SIZE` from the backend process environment. | AUS-05 |
| Exported Functions | [ExportedFunctions.md](ExportedFunctions.md) | Module root (`index.ts`) | Exposes `batchCompanySentimentBasic(sector)` and `batchCompanyNewsCollection(companies, dateFrom, dateTo, onCollection?)` to The Emperor. | AUS-06 |

## Public contract

The Emperor imports `batchCompanySentimentBasic` from [Exported Functions](ExportedFunctions.md) and passes the sector. A caller wraps it as `() => batchCompanySentimentBasic(sector)` to satisfy the shared `AnalysisRunner` contract. For news it calls `batchCompanyNewsCollection`, which returns one [`CompanyNewsCollectionResult`](../Shared/GlobalType.md#news-types) per company.

## Agreed decisions

- **AI provider:** DeepSeek first. The research helper uses `deepseek-flash` with its built-in web search tool (`deepseek_web_search`). Each analysis defines its result type and validates the fields returned by the provider.
- **Analysis definition:** an analysis is defined by an industry sector, an analysis type with its expected output, and a time window. The sector and analysis type select the prompt. The call function passes the window in days and the run time to [Helpers](Helpers.md), which writes the relative window and its exact UTC bounds into the prompt.
- **Prompts:** any prompt file named `Prompts/SentimentAnalysis/<sector>.sentiment.md` for a sector in `SECTORS` can be used without a code change. Prompts name no specific company.
- **Failure handling:** the core call retries temporary provider errors (HTTP 429, 5xx, network failures) up to twice, honouring `Retry-After`, and retries once more after a timeout or an unusable model answer. The batch skips failed calls and returns the successful results.
- **News:** the call searches one company over an inclusive date range. Items are validated, filtered by date and URL, and completed with their full text. A failed company or page fetch does not stop the others.
- **Market data:** out of scope. Adeptus Financiorum handles it.

## Dependencies

- Uses: GlobalType (SHR-01) for company and result types and sentiment ratings. Uses Value List (SHR-02) for sectors, company selection in the sentiment batch, and default sentiment windows.
- External: the DeepSeek API with its web search tool and its Fetch tool. `@mozilla/readability` and `linkedom` extract article text from HTML.

## Open decisions

- How a provider is selected once a second provider exists.
