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

- **Runtime context:** [`loadPromptBody`](Helpers.md#load-the-prompt-body) validates the identifier and front matter and returns the Markdown body. The call function prepares the company name, the window in days, the run time (`runAt`), and the answer-format instructions and passes them with the Markdown body to [`buildFinalPrompt`](Helpers.md), which adds the relative window and its exact UTC bounds. The same template serves both the 3-day and the 14-day runs.

## Writing a prompt

Follow this guide every time you propose, write, or revise an Auspex research prompt, including drafts in chat. Read [`nasdaq-ai.sentiment.md`](../../../backend/Auspex/Prompts/nasdaq-ai.sentiment.md) for the reference structure and check the target sector's company coverage in the [Value List](../Shared/ValueList.md) and its linked company list. Start with the documented front matter and a title. Use the five numbered sections below for sentiment prompts.

| Section | Reuse across sentiment prompts | Adapt to the sector |
| --- | --- | --- |
| 1. Global context and objective | Explain that the research assesses how new public information changes the supplied company's business outlook and whether it points to a wider trend. Use the supplied window and verify when each material fact first became public. Older information can establish a baseline. Later coverage qualifies only when it reveals a material new fact within the window. | Define the sector and the scope of the company outlook to assess. |
| 2. Where to look | State the search priorities and include a source table with the columns `#`, `What to look for`, and `Source`. Check the company's investor relations page, newsroom, earnings releases and calls, and SEC EDGAR filings first for Nasdaq sectors. Check major financial, business, and relevant trade coverage next. Use the remaining sources where relevant. | Pick the sources and evidence each row should cover. Include links for named sources. Choose relevant company disclosures, specialist publications, market data sources, and regulators based on the sector. |
| 3. What to look for | Look for material changes in financial performance and guidance, demand, investment and supply, competition and monetization, and regulation. Explain what changed against the prior baseline, how the finding affects the company, and whether it comes from reported results, guidance, estimates, or unconfirmed reports. Seek evidence that could challenge the initial interpretation. | Define concrete signals for the sector's business models. For Nasdaq AI, examples include paid deployments, accelerator availability, and compute capacity. For Nasdaq IT, examples include cloud bookings, ad pricing, device demand, and semiconductor inventories where relevant to the target. |
| 4. Analyze sentiment | Weigh the direction, size, and reliability of the evidence by its effect on the target. Use the five rating definitions below. | Where helpful, illustrate what a meaningful or substantial change looks like for the sector. Keep the same rating definitions. |
| 5. Assess the company and the wider trend | Check independent evidence from peers, customers, or suppliers. Factor a wider trend into the rating only when it has a concrete effect on the target. Return one rating in the supplied response format and explain the decisive evidence. | Explain how a sector development affects different business models when that distinction helps interpret the signal. |

### Source priorities and evidence checks

Make the priority order explicit in the instructions above the source table. Number rows for reference and list sources in search order. Reuse the primary-source and major-news tiers where they apply. Choose specialist sources for the evidence the sector needs. Refer to the company supplied at runtime as the target. Named peers, customers, and suppliers can appear in the table when they provide relevant contextual evidence.

Use the company name and, where useful, its ticker or a distinctive alias. Continue through the priority sources after a strong result, an empty result, or an inaccessible page. Open original documents or reporting and check publication dates. If a source is inaccessible, try a public filing, an authorized republication, or independent corroboration. Treat unverified snippets as leads and record access gaps when a research trace is available.

### Sentiment criteria and output

| Rating | Criterion |
| --- | --- |
| `very-optimistic` | Clear evidence of a substantial improvement. |
| `optimistic` | Credible evidence of a meaningful improvement. |
| `neutral` | No clear material change, or positive and negative evidence broadly balance. |
| `pessimistic` | Credible evidence of a meaningful deterioration. |
| `very-pessimistic` | Clear evidence of a substantial deterioration. |

Use the response format supplied by the call function. Count distinct original sources that materially informed the rating. Count a filing exhibit, press release, and repeated coverage of the same original disclosure once. Write a two- or three-sentence rationale with the date and year of each key development and its effect on the target. Explain both sides when the evidence balances. If a completed search yields no qualifying evidence, return neutral with a source count of zero and explain the absence of material developments in the supplied window.

## Prompt index

| Prompt identifier | Sector | Analysis type | Expected output | Status |
|---|---|---|---|---|
| [`nasdaq-ai.sentiment`](../../../backend/Auspex/Prompts/nasdaq-ai.sentiment.md) | `nasdaq-ai` | `sentiment` | [`SentimentResult`](../Shared/GlobalType.md#analysis-result-types) | Built |
| [`nasdaq-it.sentiment`](../../../backend/Auspex/Prompts/nasdaq-it.sentiment.md) | `nasdaq-it` | `sentiment` | [`SentimentResult`](../Shared/GlobalType.md#analysis-result-types) | Built |

## Logic and behavior

The prompt body defines the research method and evidence criteria. The call function supplies the target, search window, and response format at runtime.

## Dependencies

- Used by: Call functions (AUS-01).

## Verification

Before sharing a prompt draft, check that it has all five sections, a prioritized source table, evidence criteria that cover the target sector's business models, and the shared rating definitions and output rules. For a prompt file, check that the filename and front matter agree with the prompt index and that the caller can supply either search window.

In the first provider run, verify that evidence first made public outside the search window does not count toward the rating, duplicate coverage counts once, and the rationale uses the key evidence from that window to explain the company's outlook. A completed search with no qualifying evidence should yield neutral sentiment, a source count of zero, and an explanation. When a search trace is available, check coverage of the priority sources and continuity after a relevant result, an empty result, or an inaccessible source. Use the remaining sources on a best-effort basis where relevant. The minimum runtime check is one completed web search, as described in [Call functions](CallFunctions.md).
