// Reads the command-line options, collects the news, and stores them with one call log entry per company.
import { parseArgs } from "node:util";
import { batchCompanyNewsCollection } from "../../../Auspex/index.ts";
import { saveCallLog } from "../../../Librarium/Communication/CallLog.ts";
import { saveCompanyNewsCollection } from "../../../Librarium/Communication/NewsItem.ts";
import { initializeLibrarium } from "../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import type { Company } from "../../../Shared/types/domain/CompanyTypes.ts";
import { NEWS_ITEM_FETCH_STATUSES, type CompanyNewsCollectionResult } from "../../../Shared/types/news/NewsTypes.ts";
import type { NewCallLog } from "../../../Shared/types/workflows/CallLogTypes.ts";
import { COMPANIES, isCompanyInSector } from "../../../Shared/ValueList/Companies.ts";
import { SECTORS } from "../../../Shared/ValueList/Sectors.ts";
import { getDatabasePath } from "../../Config/emperorConfig.ts";

const dayMs = 86_400_000;
const defaultDaysBack = 2;

// A company listed in a second sector is researched with that sector's prompt when the sector is asked for.
function selectCompanies(companyId: string | undefined, sectorName: string | undefined): readonly Company[] {
  if (companyId !== undefined && sectorName !== undefined) throw new Error("Give --company or --sector, not both.");
  if (companyId !== undefined) {
    const selected = COMPANIES.filter(company => company.companyId === companyId);
    if (selected.length === 0) {
      const allowed = COMPANIES.map(company => company.companyId).join(", ");
      throw new Error(`Unknown company "${companyId}". Provide --company as one of: ${allowed}.`);
    }
    return selected;
  }
  if (sectorName === undefined) return COMPANIES;
  const sector = SECTORS.find(value => value === sectorName);
  if (!sector) throw new Error(`Unknown sector "${sectorName}". Provide --sector as one of: ${SECTORS.join(", ")}.`);
  return COMPANIES.filter(company => isCompanyInSector(company, sector)).map(company => ({ ...company, sector }));
}

// Saves one company as soon as it is collected. Returns false when the company failed.
function store(databasePath: string, collection: CompanyNewsCollectionResult): boolean {
  const { companyId, sector, runAt, ok, errorMessage, items } = collection;
  const log: NewCallLog = {
    runAt, callType: "company-news-collection", companyId, sector, ok, errorMessage, details: { ...collection.details },
  };
  try {
    const { insertedCount, duplicateCount } = saveCompanyNewsCollection(databasePath, items, log);
    if (!ok) {
      console.error(`${companyId} failed: ${errorMessage}`);
      return false;
    }
    const statuses = NEWS_ITEM_FETCH_STATUSES
      .map(status => ({ status, count: items.filter(item => item.fetchStatus === status).length }))
      .filter(entry => entry.count > 0)
      .map(entry => `${entry.status} ${entry.count}`)
      .join(", ");
    console.log(`${companyId}: ${insertedCount} new, ${collection.details.duplicateCount + duplicateCount} duplicates` +
      `${statuses ? `, ${statuses}` : ""}.`);
    for (const { url, overlap } of collection.flaggedTexts) {
      console.log(`${companyId}: doubtful text, summary overlap ${overlap.toFixed(2)}: ${url}`);
    }
    return true;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The news items could not be saved.";
    console.error(`${companyId} failed: ${reason}`);
    try {
      saveCallLog(databasePath, { ...log, ok: false, errorMessage: reason });
    } catch (logError) {
      console.error(`${companyId}: the call log could not be saved:`, logError instanceof Error ? logError.message : logError);
    }
    return false;
  }
}

try {
  const { values } = parseArgs({
    options: {
      from: { type: "string" }, to: { type: "string" }, company: { type: "string" }, sector: { type: "string" },
    },
  });
  const now = Date.now();
  const dateTo = values.to ?? new Date(now).toISOString().slice(0, 10);
  const dateFrom = values.from ?? new Date(now - defaultDaysBack * dayMs).toISOString().slice(0, 10);
  const companies = selectCompanies(values.company, values.sector);

  const databasePath = getDatabasePath();
  initializeLibrarium(databasePath);
  let failureCount = 0;
  await batchCompanyNewsCollection(companies, dateFrom, dateTo, collection => {
    if (!store(databasePath, collection)) failureCount++;
  });
  console.log(`News from ${dateFrom} to ${dateTo}: ${companies.length - failureCount} companies done, ${failureCount} failed.`);
  if (failureCount > 0) process.exitCode = 1;
} catch (error) {
  console.error("News collection failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
