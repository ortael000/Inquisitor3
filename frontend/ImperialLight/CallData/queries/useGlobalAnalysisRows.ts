// Loads and caches the global analysis rows of one company and day range.
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { GlobalAnalysisRow } from "../../../../backend/Shared/types/analysis-datasets/GlobalAnalysisRowTypes.ts";
import type { DayRangeType } from "../../types/explorerTypes.ts";
import { buildDateRange } from "../helpers/buildDateRange.ts";
import fetchGlobalAnalysisRows from "../requests/fetchGlobalAnalysisRows.ts";

/** Stays idle while no company is picked or the days are not a valid range. */
export default function useGlobalAnalysisRows(
  companyId: string | null,
  days: DayRangeType,
): UseQueryResult<GlobalAnalysisRow[]> {
  const isValidRange = days.startDate !== "" && days.endDate !== "" && days.startDate <= days.endDate;
  return useQuery({
    queryKey: ["globalAnalysisRows", companyId, days.startDate, days.endDate],
    queryFn: ({ signal }) => {
      if (companyId === null) throw new Error("No company picked");
      return fetchGlobalAnalysisRows(companyId, buildDateRange(days), signal);
    },
    enabled: companyId !== null && isValidRange,
  });
}
