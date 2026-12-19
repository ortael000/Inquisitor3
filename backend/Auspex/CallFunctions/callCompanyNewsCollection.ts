// Collects the news about one company over a date range with a DeepSeek web search.
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import type { Sector } from "../../Shared/types/domain/SectorTypes.ts";
import type { NewsItemRaw } from "../../Shared/types/news/NewsTypes.ts";
import type { RunFailure } from "../../Shared/types/workflows/RunResultTypes.ts";
import { COMPANIES, isCompanyInSector } from "../../Shared/ValueList/Companies.ts";
import { SOURCE_TYPES } from "../../Shared/ValueList/SourceTypes.ts";
import { getDeepSeekApiKey } from "../EnvVariable/deepSeekConfig.ts";
import { askDeepSeek } from "../Helpers/askDeepSeek.ts";
import { buildNewsPrompt } from "../Helpers/buildNewsPrompt.ts";
import { loadPromptBody } from "../Helpers/loadPromptBody.ts";
import { readNewsItems } from "../Helpers/readNewsItems.ts";

// The format documented in NewsPromptWriting.md. JSON mode is unavailable with web search, so it is asked in text.
function buildResponseFormat(sector: Sector): string {
  const companies = COMPANIES.filter(company => isCompanyInSector(company, sector))
    .map(company => `${company.companyId} (${company.name})`)
    .join(", ");
  return [
    "Perform a web search for this company before producing the list.",
    'Return only a JSON object with one required field, "items": an array of news items, empty if nothing qualifies in the window.',
    "Each item has these required fields:",
    "title: the headline as published, in its original language.",
    "url: the full http(s) address of the original page, copied from a page you found. Never guess or build an address.",
    "publishedAt: when the item was first published, inside the search window. If the page gives a time with a reliable time zone, use ISO 8601 with a numeric offset or Z, for example 2026-12-15T14:30:00-05:00. If the page gives only a date, or a time without a reliable zone, give the date only as YYYY-MM-DD. Never guess a time or a time zone.",
    "source: the name of the publisher or website.",
    `sourceType: one of ${SOURCE_TYPES.join(", ")}.`,
    "summaryEn: two or three factual sentences in English.",
    'language: the ISO 639-1 code of the original language, for example "en".',
    `companyIds: the ids of every company involved, chosen only from this list: ${companies}. Include the target's id.`,
    `sector: always "${sector}".`,
    'Example: {"items":[{"title":"...","url":"https://...","publishedAt":"2026-12-15T14:30:00-05:00","source":"Reuters","sourceType":"press","summaryEn":"...","language":"en","companyIds":["nvidia"],"sector":"nasdaq-it"}]}',
  ].join("\n");
}

export type NewsCallOutcome =
  | { ok: true; items: NewsItemRaw[]; rejectedTypeCount: number; runAt: string }
  | { ok: false; failure: RunFailure };

export async function callCompanyNewsCollection(
  promptId: string,
  company: Company,
  dateFrom: string,
  dateTo: string,
): Promise<NewsCallOutcome> {
  const { companyId } = company;
  try {
    const { body, sector } = await loadPromptBody(promptId, company, "news");
    const prompt = buildNewsPrompt(body, company.name, dateFrom, dateTo, buildResponseFormat(sector));
    const apiKey = getDeepSeekApiKey();
    const runAt = new Date().toISOString();
    const { items, rejectedTypeCount } = await askDeepSeek(apiKey, prompt, readNewsItems);
    return {
      ok: true,
      rejectedTypeCount,
      runAt,
      // The queried company is always linked, even when the answer leaves it out.
      items: items.map(item => ({ ...item, companyIds: [...new Set([...item.companyIds, companyId])] })),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The news collection failed.";
    return { ok: false, failure: { companyId, reason } };
  }
}
