// Loads and caches the sector list.
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { Sector } from "../../../../backend/Shared/types/domain/SectorTypes.ts";
import fetchSectors from "../requests/fetchSectors.ts";

export default function useSectors(): UseQueryResult<Sector[]> {
  return useQuery({ queryKey: ["sectors"], queryFn: ({ signal }) => fetchSectors(signal) });
}
