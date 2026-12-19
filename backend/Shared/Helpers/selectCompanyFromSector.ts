// Picks the companies an analysis runs on, from a sector name or "all".
import type { Company } from "../types/domain/CompanyTypes.ts";
import { COMPANIES, isCompanyInSector } from "../ValueList/Companies.ts";
import { SECTORS } from "../ValueList/Sectors.ts";

/** A company listed in a second sector is returned with the sector asked for. "all" keeps each company's own sector. */
export function selectCompanyFromSector(sectorName: string): readonly Company[] {
  if (sectorName === "all") return COMPANIES;
  const sector = SECTORS.find(value => value === sectorName);
  if (!sector) throw new Error(`Unknown sector "${sectorName}". Provide one of: all, ${SECTORS.join(", ")}.`);
  return COMPANIES.filter(company => isCompanyInSector(company, sector)).map(company => ({ ...company, sector }));
}
