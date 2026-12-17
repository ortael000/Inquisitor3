# Prompts (Auspex)

Status: Built · Design validated by the owner · Hardware prompt integration: Tested · Workbook ID: AUS-03 · Folder: `backend/Auspex/Prompts/`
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

The Auspex worksheet in [InquisitorPlan.xlsx](../../../InquisitorPlan.xlsx) records individual prompts and their statuses.

The [Semiconductors & Hardware Technology prompt](../../../backend/Auspex/Prompts/SentimentAnalysis/semiconductors-hardware.sentiment.md) covers chip design, memory, foundries, chipmaking equipment, servers, and networking hardware.

The [Military Weapons & Defense Manufacturing prompt](../../../backend/Auspex/Prompts/SentimentAnalysis/defense-weapons-us-europe.sentiment.md) covers military systems, equipment, and component suppliers. It evaluates funding, procurement, contract execution, deliveries, costs, and export decisions through their effect on the target company's financial outlook.

## News collection prompts

Each sector also has a `NewsCollection/<sector>.news.md` prompt (`analysisType: news`) that asks the model to list the news and publications about one company in the search window. It does not rate them. The five prompts keep the sources and priority order of the sentiment prompts and add a `Type` column with `SOURCE_TYPES` values. The response format is appended by the caller at runtime and documented in [NewsPromptWriting.md](NewsPromptWriting.md#runtime-response-format). `loadPromptBody` serves these prompts without change, and `buildNewsPrompt` adds the inclusive date window. The [news call](CallFunctions.md#news-call) builds the format and validates the items. On 2026-12-16 one live run used the Nasdaq IT prompt. The other four are untested against DeepSeek.

## Logic and behavior

The prompt body defines the research method and evidence criteria. The call function supplies the target, search window, and response format at runtime.

## Dependencies

- Used by: Call functions (AUS-01).

## Verification

Use the review checklist in the authoring guide. For a prompt file, verify that the filename and front matter agree with its Auspex worksheet entry and that the caller can supply all three default search windows.

An offline run loaded the automotive prompt for all ten companies. The assembled provider requests contained the target company, exact UTC bounds for each search window, and the supplied response format.

The hardware integration check verified the prompt body, target, exact UTC bounds, and response instructions in all 40 mocked requests. Live source coverage and rationale quality remain to be verified with DeepSeek.

The defense integration check verified the prompt body, target, exact UTC bounds, and response instructions for 40 mocked requests. Mocked responses verified integration and left live source coverage and rationale quality open.

In the first provider run, verify that evidence first made public outside the search window does not count toward the rating, duplicate coverage counts once, and the rationale uses the key evidence from that window to explain the company's outlook. A completed search with no qualifying evidence should yield neutral sentiment, a source count of zero, and an explanation. When a search trace is available, check coverage of the priority sources and continuity after a relevant result, an empty result, or an inaccessible source. Use the remaining sources on a best-effort basis where relevant. The minimum runtime check is one completed web search, as described in [Call functions](CallFunctions.md).
