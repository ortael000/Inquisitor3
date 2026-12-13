// Defines the date range and filter types shared by the Explorer page and CallData.
import type { Sector } from "../../../backend/Shared/types/domain/SectorTypes.ts";

/** UTC timestamps in Date.toISOString() format: from is inclusive and to is exclusive. */
export interface DateRangeType {
  from: string;
  to: string;
}

/** The two calendar days picked by the user, as YYYY-MM-DD. The end day is included. */
export interface DayRangeType {
  startDate: string;
  endDate: string;
}

/** What the user picked in the Explorer filter bar. A null means nothing picked yet. */
export interface ExplorerFiltersType {
  days: DayRangeType;
  sector: Sector | null;
  companyId: string | null;
}
