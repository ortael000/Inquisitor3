# Prompts (Auspex)

Status: Built · Scope: hardware prompt integration Tested; daily news prompts Built (loader-checked, never run with the real DeepSeek API) · Workbook ID: AUS-03 · Folder: `backend/Auspex/Prompts/`
Module: [Auspex](Auspex.md)

## Purpose and scope

The prompt texts used by the call functions. Each prompt targets one industry sector and one analysis type, and each analysis type has its own expected output. The owner writes and refines the prompt texts.

## Inputs, outputs, and types

- **Storage:** one Markdown file per prompt in `backend/Auspex/Prompts/`, named `<sector>.<analysisType>.md`, for example `nasdaq-it.sentiment.md`. Subfolders by analysis type: `SentimentAnalysis/` holds `sentiment` prompts and `NewsCollection/` holds `news` prompts. A short header gives the sector and analysis type, followed by the prompt text in plain prose.
- **Sector:** the owner defines sectors at a granular level and may include where the companies are quoted, for example a sector for large IT companies listed on Nasdaq. There is no separate geographic scope. Auspex uses only the `Sector` type from [GlobalType](../Shared/GlobalType.md). The sector values live in the sector list in [Value List](../Shared/ValueList.md) (SHR-02).
- **Identifier:** `<sector>.<analysisType>`, the filename without its extension. The global function and call functions receive this identifier.
- **Header:** front matter with `sector` and `analysisType`, followed by the prompt text, for example:

  ```markdown
  ---
  sector: nasdaq-it
  analysisType: sentiment
  ---
  You are a financial news analyst. ...
  ```

- **Runtime context:** [`loadPromptBody`](Helpers.md#load-the-prompt-body) validates the identifier and front matter and returns the Markdown body and analysis sector. The call function prepares the company name, the window in days, the run time (`runAt`), and the answer-format instructions and passes them with the Markdown body to [`buildFinalPrompt`](Helpers.md), which adds the relative window and its exact UTC bounds. The same template serves the 1-, 3-, and 14-day runs.

## Authoring guides

Use the guide for the requested analysis type before drafting or revising its prompt.

| Analysis type | Guide |
| --- | --- |
| `sentiment` | [SentimentPromptWriting.md](SentimentPromptWriting.md) |
| `news` | [NewsPromptWriting.md](NewsPromptWriting.md) |

The [Semiconductors & Hardware Technology prompt](../../../backend/Auspex/Prompts/SentimentAnalysis/semiconductors-hardware.sentiment.md) covers chip design, memory, foundries, chipmaking equipment, servers, and networking hardware.

The [Military Weapons & Defense Manufacturing prompt](../../../backend/Auspex/Prompts/SentimentAnalysis/defense-weapons-us-europe.sentiment.md) covers military systems, equipment, and component suppliers. It evaluates funding, procurement, contract execution, deliveries, costs, and export decisions through their effect on the target company's financial outlook.

## News collection prompts

Each sector also has a `NewsCollection/<sector>.news.md` prompt (`analysisType: news`) that asks the model to list the news and publications about one company in the search window. It does not rate them. The five prompts keep the sources and priority order of the sentiment prompts and add a `Type` column with `SOURCE_TYPES` values. The response format is appended by the caller at runtime and documented in [NewsPromptWriting.md](NewsPromptWriting.md#runtime-response-format). `loadPromptBody` serves these prompts without change, and `buildNewsPrompt` adds the inclusive date window. The [news call](CallFunctions.md#news-call) builds the format and validates the items. On 2026-12-16 one live run used the Nasdaq IT prompt. The other four are untested against DeepSeek.

## Daily news prompts

The daily news sentiment rates a company's stored articles of one UTC day, without web search. There is one short file per sector, `DailyNewsSentiment/<sector>.dailynews.md`, with the front matter `sector` and `analysisType: dailynews` (five files: `nasdaq-it`, `nasdaq-ai`, `automotive-us-europe`, `semiconductors-hardware`, `defense-weapons-us-europe`). The body is only the sector part: a first line `SECTOR: <label>`, then `LOOK FOR:` (the facts that matter in that sector) and `METHOD:` (how to weigh them). The owner edits these files.

The common instructions (role, question, what to keep, source weighting, method, score scale, answer format) live in code, in [`buildDailyNewsPrompt`](Helpers.md#daily-news-prompt), not in the files. To change the shared wording, change the code and its test; to change one sector's emphasis, edit its file. The files are built and tested (each is accepted by the loader) but have never been run against the real DeepSeek API.

## Logic and behavior

The prompt body defines the research method and evidence criteria. The call function supplies the target, search window, and response format at runtime.

## Dependencies

- Used by: Call functions (AUS-01).

## Verification

Use the review checklist in the authoring guide. For a prompt file, verify that the filename and front matter agree with the sector it covers and that the caller can supply all three default search windows.

With mocked requests, verify that each assembled request contains the prompt body, the target company, exact UTC bounds for each search window, and the response format. Live source coverage and rationale quality remain to be verified with DeepSeek.

In the first provider run, verify that evidence first made public outside the search window does not count toward the rating, duplicate coverage counts once, and the rationale uses the key evidence from that window to explain the company's outlook. A completed search with no qualifying evidence should yield neutral sentiment, a source count of zero, and an explanation. When a search trace is available, check coverage of the priority sources and continuity after a relevant result, an empty result, or an inaccessible source. Use the remaining sources on a best-effort basis where relevant. The minimum runtime check is one completed web search, as described in [Call functions](CallFunctions.md).
