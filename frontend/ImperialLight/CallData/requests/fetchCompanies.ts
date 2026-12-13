// Requests the list of companies from the API.
import type { Company } from "../../../../backend/Shared/types/domain/CompanyTypes.ts";
import getJson from "../helpers/getJson.ts";

function isCompany(item: unknown): item is Company {
  if (typeof item !== "object" || item === null) return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.companyId === "string" &&
    typeof record.name === "string" &&
    typeof record.ticker === "string" &&
    typeof record.sector === "string"
  );
}

export default async function fetchCompanies(signal?: AbortSignal): Promise<Company[]> {
  const body = await getJson("/api/companies", {}, signal);
  if (!Array.isArray(body) || !body.every(isCompany)) {
    throw new Error("The companies response does not match the Company type");
  }
  return body;
}
