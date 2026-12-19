// Collects the news about one company and their full text.
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import type { NewsItemClean, NewsItemNew, CompanyNewsCollectionCallDetails, CompanyNewsCollectionResult } from "../../Shared/types/news/NewsTypes.ts";
import { callCompanyNewsCollection } from "../CallFunctions/callCompanyNewsCollection.ts";
import { cleanNewsItems } from "../Helpers/cleanNewsItems.ts";
import { fetchFullText } from "../Helpers/fetchFullText.ts";
import type { PublishedAt } from "../Helpers/readPublishedAt.ts";

const parallelFetches = 5;
const dayMs = 86_400_000;

// Two times more than a day apart. When either is only a date, the calendar dates are compared.
function datesDisagree(given: PublishedAt, page: PublishedAt): boolean {
  const exact = given.publishedPrecision === "minute" && page.publishedPrecision === "minute";
  const time = (value: PublishedAt): number =>
    Date.parse(exact ? value.publishedAt : value.publishedAt.slice(0, 10));
  return Math.abs(time(given) - time(page)) > dayMs;
}

async function addFullText(
  items: readonly NewsItemClean[],
  queriedCompanyId: string,
  collectedAt: string,
): Promise<{ items: NewsItemNew[]; dateMismatchCount: number; flaggedTexts: CompanyNewsCollectionResult["flaggedTexts"] }> {
  const stored: NewsItemNew[] = [];
  const flaggedTexts: CompanyNewsCollectionResult["flaggedTexts"] = [];
  let dateMismatchCount = 0;
  for (let start = 0; start < items.length; start += parallelFetches) {
    const group = items.slice(start, start + parallelFetches);
    stored.push(...await Promise.all(group.map(async item => {
      const { published, lowOverlap, ...fetched } = await fetchFullText(item.normalizedUrl, item);
      if (lowOverlap !== undefined) flaggedTexts.push({ url: item.normalizedUrl, overlap: lowOverlap });
      // The page's own date is preferred over the one given by DeepSeek.
      if (published && datesDisagree(item, published)) dateMismatchCount++;
      return { ...item, ...published, ...fetched, queriedCompanyId, collectedAt };
    })));
  }
  return { items: stored, dateMismatchCount, flaggedTexts };
}

/** Never throws: a failed company returns ok false with no items. The caller checks the date range first. */
export async function buildCompanyNewsCollection(
  company: Company,
  dateFrom: string,
  dateTo: string,
): Promise<CompanyNewsCollectionResult> {
  const { companyId, sector } = company;
  const details: CompanyNewsCollectionCallDetails = {
    dateFrom, dateTo, receivedCount: 0, rejectedTypeCount: 0, rejectedDateCount: 0, rejectedUrlCount: 0,
    duplicateCount: 0, insertedCount: 0, fullTextMissingCount: 0, dateMismatchCount: 0,
    textFlaggedCount: 0,
  };
  const startedAt = new Date().toISOString();
  const failed = (errorMessage: string): CompanyNewsCollectionResult =>
    ({ companyId, sector, ok: false, errorMessage, items: [], details, flaggedTexts: [], runAt: startedAt });
  try {
    const outcome = await callCompanyNewsCollection(`${sector}.news`, company, dateFrom, dateTo);
    if (!outcome.ok) return failed(outcome.failure.reason);

    const cleaned = cleanNewsItems(outcome.items, dateFrom, dateTo);
    const completed = await addFullText(cleaned.items, companyId, new Date().toISOString());
    // A page date can move an item out of the searched days.
    const items = completed.items.filter(item => {
      const day = item.publishedAt.slice(0, 10);
      return day >= dateFrom && day <= dateTo;
    });
    // Only the items that stay are reported.
    const flaggedTexts = completed.flaggedTexts.filter(flagged => items.some(item => item.normalizedUrl === flagged.url));
    return {
      companyId, sector, ok: true, errorMessage: null, items, flaggedTexts, runAt: outcome.runAt,
      details: {
        ...details,
        receivedCount: outcome.items.length + outcome.rejectedTypeCount,
        rejectedTypeCount: outcome.rejectedTypeCount,
        rejectedDateCount: cleaned.rejectedDateCount + completed.items.length - items.length,
        rejectedUrlCount: cleaned.rejectedUrlCount,
        duplicateCount: cleaned.duplicateCount,
        fullTextMissingCount: items.filter(item => item.fullText === null).length,
        dateMismatchCount: completed.dateMismatchCount,
        textFlaggedCount: flaggedTexts.length,
      },
    };
  } catch (error) {
    return failed(error instanceof Error ? error.message : "The news collection failed.");
  }
}
