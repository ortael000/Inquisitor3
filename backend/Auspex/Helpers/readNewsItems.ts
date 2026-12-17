// Validates the news items in a provider answer and drops the ones that do not match the item contract.
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";
import type { RawNewsItem } from "../../Shared/types/news/NewsTypes.ts";
import { COMPANIES } from "../../Shared/ValueList/Companies.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";
import { SOURCE_TYPES } from "../../Shared/ValueList/SourceTypes.ts";
import { readPublishedAt } from "./readPublishedAt.ts";

const knownCompanyIds: ReadonlySet<string> = new Set(COMPANIES.map(company => company.companyId));

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

// Returns undefined for an invalid item. Unknown company IDs are removed and the item is kept.
function readItem(value: unknown, now: number): RawNewsItem | undefined {
  if (!isRecord(value)) return undefined;
  const { title, url, source, summaryEn, language, companyIds } = value;
  const sourceType = SOURCE_TYPES.find(type => type === value.sourceType);
  const sector = SECTORS.find(name => name === value.sector);
  const published = readPublishedAt(value.publishedAt, now);
  if (!isText(title) || !isText(url) || !published || !isText(source) || !sourceType ||
      !isText(summaryEn) || !isText(language) || !sector ||
      !Array.isArray(companyIds) || !companyIds.every(id => typeof id === "string")) {
    return undefined;
  }
  return {
    title: title.trim(), url: url.trim(), ...published, source: source.trim(), sourceType,
    summaryEn: summaryEn.trim(), language: language.trim(), sector,
    companyIds: [...new Set(companyIds.filter((id: string) => knownCompanyIds.has(id)))],
  };
}

export function readNewsItems(answer: Record<string, unknown>): { items: RawNewsItem[]; rejectedTypeCount: number } {
  if (!Array.isArray(answer.items)) throw new Error("DeepSeek did not return a list of news items.");
  const now = Date.now();
  const items = answer.items.map(item => readItem(item, now)).filter(item => item !== undefined);
  return { items, rejectedTypeCount: answer.items.length - items.length };
}
