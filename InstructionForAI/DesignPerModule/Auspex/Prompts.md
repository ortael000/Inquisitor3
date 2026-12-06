# Prompts (Auspex)

Status: Built · Design validated by the owner · Workbook ID: AUS-03 · Folder: `backend/Auspex/Prompts/`
Module: [Auspex](Auspex.md)

## Purpose and scope

The prompt texts used by the call functions. Each prompt targets one industry sector and one analysis type, and each analysis type has its own expected output. The owner writes and refines the prompt texts.

## Inputs, outputs, and types

- **Storage:** one Markdown file per prompt in `backend/Auspex/Prompts/`, named `<sector>.<analysisType>.md`, for example `nasdaq-it.sentiment.md`. A short header gives the sector and analysis type, followed by the prompt text in plain prose.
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

- **Runtime context:** the call function prepares the company name, the window in days, the run time (`runAt`), and the answer-format instructions and passes them with the Markdown body to [`buildFinalPrompt`](Helpers.md), which adds the relative window and its exact UTC bounds. The same template serves both the 3-day and the 14-day runs.

## Prompt index

| Prompt identifier | Sector | Analysis type | Expected output | Status |
|---|---|---|---|---|
| [`nasdaq-ai.sentiment`](../../../backend/Auspex/Prompts/nasdaq-ai.sentiment.md) | `nasdaq-ai` | `sentiment` | [`SentimentResult`](../Shared/GlobalType.md#analysis-result-types) | Built |

## Logic and behavior

Not applicable: this component holds prompt texts.

## Dependencies

- Used by: Call functions (AUS-01).

## Verification

Check that the filename and front matter agree with the prompt index and that the caller can supply either search window. In the first provider run, verify that evidence first made public outside the search window does not count toward the rating and that duplicate coverage counts once. Check that the rationale explains the rating in two or three sentences using the key evidence from that window and its effect on the company's outlook. A completed search with no qualifying evidence should yield neutral sentiment, a source count of zero, and an explanation of the lack of qualifying evidence.

For `nasdaq-ai.sentiment`, check the provider’s search trace, when available, to confirm that each company and window covered the first-priority sources: the target’s own investor relations page, newsroom, and SEC EDGAR filings, then the major news outlets. Verify that the search continues after finding a relevant result, an empty result, or an inaccessible source. Covering the rest of the source list is the model’s best effort. The call function only checks that at least one web search completed, as described in [Call functions](CallFunctions.md). Prompts name no specific company, so adding a company to a sector needs no prompt change.
