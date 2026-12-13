// Loads and caches the company list.
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { Company } from "../../../../backend/Shared/types/domain/CompanyTypes.ts";
import fetchCompanies from "../requests/fetchCompanies.ts";

export default function useCompanies(): UseQueryResult<Company[]> {
  return useQuery({ queryKey: ["companies"], queryFn: ({ signal }) => fetchCompanies(signal) });
}
