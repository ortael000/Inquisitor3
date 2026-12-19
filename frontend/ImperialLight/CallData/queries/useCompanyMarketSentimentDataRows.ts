// Loads and caches the company market sentiment data rows of one company and day range.
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { CompanyMarketSentimentDataRow } from "../../../../backend/Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import type { DayRangeType } from "../../types/explorerTypes.ts";
import { buildDateRange } from "../helpers/buildDateRange.ts";
import fetchCompanyMarketSentimentDataRows from "../requests/fetchCompanyMarketSentimentDataRows.ts";

/** Stays idle while no company is picked or the days are not a valid range. */
export default function useCompanyMarketSentimentDataRows(
  companyId: string | null,
  days: DayRangeType,
): UseQueryResult<CompanyMarketSentimentDataRow[]> {
  const isValidRange = days.startDate !== "" && days.endDate !== "" && days.startDate <= days.endDate;
  return useQuery({
    queryKey: ["companyMarketSentimentDataRows", companyId, days.startDate, days.endDate],
    queryFn: ({ signal }) => {
      if (companyId === null) throw new Error("No company picked");
      return fetchCompanyMarketSentimentDataRows(companyId, buildDateRange(days), signal);
    },
    enabled: companyId !== null && isValidRange,
  });
}
