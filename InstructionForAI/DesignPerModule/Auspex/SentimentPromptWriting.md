# Writing an Auspex sentiment prompt

Use this guide to draft, write, or revise a sector prompt for `analysisType: sentiment`, including drafts in chat. The prompt assesses how new public evidence changes the supplied company's business outlook over one search window.

## Before writing

- Read the [Shared Value List](../Shared/ValueList.md) and its linked company list. Identify the sector's business models, listings, and material geographic exposures.
- Use the [Nasdaq AI sentiment prompt](../../../backend/Auspex/Prompts/SentimentAnalysis/nasdaq-ai.sentiment.md) as the reference for structure. Use the [market-source registry](../../Architecture&CodePractices/Market-Trend-and-Sentiment-Data-Sources.md) to find sources suited to the sector.
- Check the [sentiment caller](../../../backend/Auspex/CallFunctions/callCompanySentimentBasic.ts) for the response format and validation rules, and the [shared result type](../Shared/GlobalType.md#analysis-result-types) for the application contract.

Save each runtime prompt as `backend/Auspex/Prompts/SentimentAnalysis/<sector>.sentiment.md`. Start with `sector` and `analysisType: sentiment` in YAML front matter, then the title and the five sections below. The caller supplies the target company, exact UTC bounds, and JSON response instructions at runtime. Refer to those inputs in the prompt body.

## 1. Objective and scope

State which businesses and markets the analysis covers. Ask the model to identify the new public information that materially changes the target's outlook.

Check when each material fact first became public. Use older information to establish the baseline. Include later coverage of an older event when it reveals a material new fact within the window. For scheduled data releases, distinguish the publication date from the period measured.

## 2. Sources in search order

Write a ranked table with `Priority`, `Source`, and `Evidence to look for`. Link named sources and give a public fallback where access is uncertain. Each source should cover a priority driver or help verify a decisive claim.

1. **First pass.** Check company disclosures, relevant filings, and the original authorities for the sector's most consequential drivers. For a recall, check the regulator's notice. For an inventory surprise, check the institution that published the data.
2. **Independent reporting.** Check major financial reporting and specialist outlets for original reporting, missing context, and challenges to the initial interpretation.
3. **Targeted corroboration.** Use market data and disclosures from relevant customers, suppliers, or peers to test the main findings.

Search by company name and use the ticker, brand, product, or local-language terms when they improve coverage. Continue through applicable priority sources after a strong result, an empty result, or an inaccessible page. Open the original publication when available. Use headlines, snippets, and social posts to locate evidence that can be verified.

## 3. Sector research methodology

Rank the drivers by likely impact on the companies covered. For each driver, specify **what to check → what to compare it with → how it affects the target**. Adjust the order to the target's business model and exposure.

| Driver | What to check | Comparison and company impact |
| --- | --- | --- |
| Regulation and trade | Official text, legal stage, effective date, and affected products or markets | Compare with current rules. Trace the effect on market access, compliance costs, pricing, or volumes. |
| Oil and raw materials | Relevant benchmark, inventory or production release, and company disclosures on exposure | Compare with prior levels or company assumptions. Check whether hedging or pricing clauses absorb the move before assessing the effect on costs or cash flow. |
| Technology breakthroughs | Original results, independent benchmarks, production deployments, and paid adoption | Compare with existing performance and unit economics. Check whether cost, capacity, or adoption can change the target's sales, margins, or competitive position. |
| Demand and competition | Orders, sales, pricing, market share, and guidance | Compare with prior guidance or a comparable period. Check whether volume growth comes with discounting, a change in product mix, or weaker margins. |

Use the drivers relevant to the sector and add sector-specific signals where they affect the rating. For automotive, distinguish registrations, deliveries, and orders. For AI infrastructure, distinguish announced capacity, available capacity, and paid usage. Identify each decisive claim as a reported result, guidance, third-party estimate, or unconfirmed report.

## 4. Sentiment decision

Weigh the direction and size of the company impact, the strength of the evidence, and the target's exposure. Seek evidence that could reverse the initial assessment. Use a sector trend in the rating when there is a concrete path to company impact.

| Rating | Criterion |
| --- | --- |
| `very-optimistic` | Clear evidence of a substantial improvement. |
| `optimistic` | Credible evidence of a meaningful improvement. |
| `neutral` | No clear material change, or positive and negative evidence broadly balance. |
| `pessimistic` | Credible evidence of a meaningful deterioration. |
| `very-pessimistic` | Clear evidence of a substantial deterioration. |

## 5. Response

Follow the caller's response format. The model returns `sentiment`, `sourceCount`, and `rationale`. The backend adds the runtime metadata to build `CompanySentimentBasicResult`.

Count distinct original sources that materially informed the rating. Count a filing exhibit, press release, and articles repeating the same disclosure once. In two or three sentences, give the date and year of each decisive development, explain its company impact, and connect it to the rating. Explain both sides when the evidence broadly balances.

When a completed search yields no qualifying evidence, return `neutral` with `sourceCount: 0` and explain that the search found no material developments in the supplied window.

## Review before sharing

- Confirm the filename and front matter match the sector and analysis type.
- Check that the source order fits the sector's highest-impact drivers and that the method covers the business models in the company list.
- Check that the prompt works with the 7-day default search window and follows the caller's response format.
- Walk through a material new disclosure, repeated coverage of an older event, conflicting evidence, and a completed search with no qualifying evidence. Confirm that each case leads to a clear rating and source count.
