# Writing an Auspex news collection prompt

Use this guide to draft, write, or revise a sector prompt for `analysisType: news`, including drafts in chat. The prompt asks the model to list the public news and publications about the supplied company within one search window. It does not rate or interpret them.

## Before writing

- Read the [Shared Value List](../Shared/ValueList.md) and its linked company list. Identify the sector's business models and listings.
- Start from the sector's existing [sentiment prompt](SentimentPromptWriting.md) and keep its sources and their priority order. Use the [market-source registry](../../Architecture&CodePractices/Market-Trend-and-Sentiment-Data-Sources.md) for sources missing from it.
- Check the [shared news types](../Shared/GlobalType.md#news-types) for the item contract and the [`SOURCE_TYPES` values](../Shared/ValueList.md#call-types-and-source-types).

Save each runtime prompt as `backend/Auspex/Prompts/NewsCollection/<sector>.news.md`. Start with `sector` and `analysisType: news` in YAML front matter, then the title and the five sections below. The caller supplies the target company, exact UTC bounds, and the response format at runtime. The prompt body never lists the JSON fields.

## 1. Objective and scope

State which businesses the collection covers. Ask for one entry per qualifying publication and say that rating and interpretation happen later. Require that each item's first publication date falls in the window. Later coverage of an older event qualifies only with a material new fact. For scheduled data releases, use the publication date.

## 2. Sources in search order

Reuse the sector's ranked source table from its sentiment prompt, with the columns `Priority` (or `#`), `Type`, `Source`, and `Evidence to look for`. `Type` holds one or two `SOURCE_TYPES` values for the source and is a guide only. The model classifies each item by its actual publisher. Add no source type without a source that produces it.

Tell the model to search by company name and alias, to continue after a strong, empty, or inaccessible result, and to copy the real address of each original page.

## 3. What to collect

List the sector's categories from the sentiment prompt's drivers. Collect items where the target is the subject or is materially affected, and skip pages that only mention it.

## 4. Rules for each item

One item per original publication, no invented or built addresses, a two- or three-sentence English summary without opinion, the original language, every company involved, and a source type from the allowed values.

## 5. Response

Follow the caller's response format. Return every qualifying item, or an empty list when the completed search finds none.

## Runtime response format

The caller appends this text after the prompt body and window. Values in braces are filled in by the code.

```text
Perform a web search for this company before producing the list.
Return only a JSON object with one required field, "items": an array of news items, empty if nothing qualifies in the window.
Each item has these required fields:
title: the headline as published, in its original language.
url: the full http(s) address of the original page, copied from a page you found. Never guess or build an address.
publishedAt: when the item was first published, inside the search window. If the page gives a time with a reliable time zone, use ISO 8601 with a numeric offset or Z, for example 2026-12-15T14:30:00-05:00. If the page gives only a date, or a time without a reliable zone, give the date only as YYYY-MM-DD. Never guess a time or a time zone.
source: the name of the publisher or website.
sourceType: one of {SOURCE_TYPES}.
summaryEn: two or three factual sentences in English.
language: the ISO 639-1 code of the original language, for example "en".
companyIds: the ids of every company involved, chosen only from this list: {companyId and name of each company in the sector}. Include the target's id.
sector: always "{sector}".
Example: {"items":[{"title":"...","url":"https://...","publishedAt":"2026-12-15T14:30:00-05:00","source":"Reuters","sourceType":"press","summaryEn":"...","language":"en","companyIds":["nvidia"],"sector":"nasdaq-it"}]}
```

The provider rejects JSON mode when web search is active, so the format is requested in text and the code validates each item.

## Review before sharing

- Confirm the filename and front matter match the sector and analysis type.
- Check that the source table matches the sector's sentiment prompt and that every `Type` value is in `SOURCE_TYPES`.
- Check that the prompt works with the 1-, 3-, and 14-day default windows and with the caller's response format.
- Walk through a new disclosure, repeated coverage of an older event, a syndicated copy, and a completed search with no qualifying items.
