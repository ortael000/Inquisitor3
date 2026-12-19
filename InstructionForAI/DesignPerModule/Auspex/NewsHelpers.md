# News helpers (Auspex)

Status: Tested · Workbook ID: AUS-04 · Folder: `backend/Auspex/Helpers/`
Module: [Auspex](Auspex.md) · Part of [Helpers](Helpers.md)

## Purpose and scope

Helpers used only by news collection: build the news prompt, read and clean the returned items, download and validate each article's full text, and check that a URL is safe to download. Sentiment work does not need this document.

## Helpers

| Helper | Input and output | Behavior |
| --- | --- | --- |
| `buildNewsPrompt` | body, company name, `dateFrom`, `dateTo`, response format → `string` | Same layout as [`buildFinalPrompt`](Helpers.md#build-the-final-prompt), with inclusive dates. Rejects blank text, impossible dates, and a start after the end. |
| `readNewsItems` | answer object → `{ items: NewsItemRaw[]; rejectedTypeCount }` | Throws when `items` is not a list. Drops and counts invalid items. Removes unknown company IDs and keeps the item. |
| `readPublishedAt` | value, `now` → `{ publishedAt; publishedPrecision }` or `undefined` | Accepts `YYYY-MM-DD`, or a date and time with `Z` or an offset from -14:00 to +14:00, and converts to UTC. A date alone is placed at 12:00 UTC with precision `day`. Rejects impossible dates, a time without a zone, and more than 24 hours ahead. |
| `readPublishedMeta` | page document, `now` → `PublishedAt` or `null` | Reads the `article:published_time` meta tag, then `datePublished` in JSON-LD (one object, a list, or `@graph`), with the rules of `readPublishedAt`. Never throws. |
| `cleanNewsItems` | items, `dateFrom`, `dateTo` → `{ items: NewsItemClean[]; rejectedDateCount; rejectedUrlCount; duplicateCount }` | Drops items whose UTC day is outside the range and non-`http(s)` URLs, removes `utm_*` parameters and `#fragment`, and merges the companies of duplicates. |
| `fetchFullText` | `url`, `{ title; summaryEn; language }` → `{ fullText; fetchStatus; fetchError; published?; lowOverlap? }` | Never throws. See below. |
| `validateFullText` | `text`, `{ title; summaryEn; language }` → `{ text; rejectReason; flagged; overlap }` | Fixed rules, no AI and no network. See below. |
| `isSafeUrl` | `url` → `Promise<boolean>` | Accepts only `http` and `https` without credentials, whose host resolves to public addresses only. Refuses loopback, private, link-local, CGNAT, multicast, and reserved ranges in IPv4 and IPv6. Rejects (throws) when the name cannot be resolved. |
| `postToDeepSeekFetch` | `url` → page content as Markdown | Calls `POST https://api.deepseek.com/v1/tools/fetch`. |

`fetchFullText` first requests the page directly (15 seconds, browser User-Agent, HTML only, the page's character set) and extracts the article with Readability. Text under 500 characters counts as a failure. HTTP 401 and 402 give `paywall`, 403 and 429 `blocked`, 404 and 410 `not_found`, anything else `error`. Except for `not_found`, it then tries the DeepSeek fetch, which also needs at least 500 characters and gives `deepseek_fetch`. Each text must then pass `validateFullText`; a rejected direct text sends the page to the DeepSeek fetch and, if that fails too, gives `error` with `fetchError` `invalid text: <reason>`. If both requests fail, the direct status and message are kept. The stored text is cut at 50,000 characters.

[`validateFullText`](../../../backend/Auspex/Helpers/validateFullText.ts) applies three rules, with the thresholds as named constants in the file:

1. Short lines (under 80 characters) that open the text are removed up to the last one that names a banner or menu (cookies, sign in, skip to content, advertisement, and similar).
2. Under 800 characters, the text is rejected: `banner without content` if rule 1 removed something, otherwise `too short without title` unless the normalised title appears in the text.
3. When less than 25% of the summary's words of 4 letters or more (common words excluded) appear in the text, it is `flagged` and kept. This rule applies only when the item's `language` is English: the summary is in English, so another language is never flagged.

`lowOverlap` is the share of words found, returned only for a flagged text.

After a direct download, `fetchFullText` also returns the page's own date in `published` when it declares a valid one. The date is also kept when the direct text is rejected. Failed or blocked pages give none.

Before every download `fetchFullText` calls `isSafeUrl`. It follows redirects itself, at most 5, and checks each new address. A refused address is not downloaded and not sent to the DeepSeek fetch: the item is kept with `fetchStatus` `blocked` and `fetchError` `unsafe url`. A host name that cannot be resolved is not a refusal: the error is handled like any failed direct request, and the DeepSeek fetch is still tried.

Limits: a video page or a site with a heavy footer can give menu text along with the article. The name is resolved again by the download, so a server that changes its answer between the two (DNS rebinding) is not covered.

## Dependencies

- Used by the news call in [Call functions](CallFunctions.md) (AUS-01) and by `batchCompanyNewsCollection` in [Global functions](GlobalFunctions.md) (AUS-02). The Emperor's [stored text cleanup script](../TheEmperor/Scripts.md) uses `validateFullText`.
- Uses the Shared [news types](../Shared/GlobalType.md#news-types) and [source types](../Shared/ValueList.md#call-types-and-source-types) (SHR-01, SHR-02).
- External: the DeepSeek Fetch tool, `@mozilla/readability`, and `linkedom`.

## Verification

Each helper has a `.test.ts` file next to it in `backend/Auspex/Helpers/`.

## Open decisions

- None.
