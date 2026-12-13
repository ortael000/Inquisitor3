// Requests the global analysis rows of one company, splitting any request the API may have cut.
import type { GlobalAnalysisRow } from "../../../../backend/Shared/types/analysis-datasets/GlobalAnalysisRowTypes.ts";
import type { DateRangeType } from "../../types/explorerTypes.ts";
import getJson from "../helpers/getJson.ts";

/** The API maximum for /api/global-analysis-rows. */
export const ROWS_LIMIT = 50_000;

const HOUR_MS = 60 * 60 * 1000;

type FetchSliceType = (range: DateRangeType) => Promise<GlobalAnalysisRow[]>;

function isRow(item: unknown): item is GlobalAnalysisRow {
  if (typeof item !== "object" || item === null) return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.companyId === "string" &&
    typeof record.startAt === "string" &&
    typeof record.open === "number" &&
    typeof record.high === "number" &&
    typeof record.low === "number" &&
    typeof record.close === "number" &&
    typeof record.volume === "number"
  );
}

/**
 * Gets every row of the range, newest first. A slice that comes back with exactly `limit` rows may be cut,
 * so it is split in two halves that are fetched and joined. Halves never overlap: from is inclusive, to is exclusive.
 */
export async function collectRowsInSlices(
  fetchSlice: FetchSliceType,
  range: DateRangeType,
  limit: number,
): Promise<GlobalAnalysisRow[]> {
  const rows = await fetchSlice(range);
  if (rows.length < limit) return rows;

  const start = Date.parse(range.from);
  const end = Date.parse(range.to);
  if (end - start <= HOUR_MS) {
    throw new Error(`A slice of one hour or less still returned ${limit} rows`);
  }
  const middle = new Date(start + Math.floor((end - start) / 2)).toISOString();
  const [earlier, later] = await Promise.all([
    collectRowsInSlices(fetchSlice, { from: range.from, to: middle }, limit),
    collectRowsInSlices(fetchSlice, { from: middle, to: range.to }, limit),
  ]);
  return [...later, ...earlier];
}

export default async function fetchGlobalAnalysisRows(
  companyId: string,
  range: DateRangeType,
  signal?: AbortSignal,
): Promise<GlobalAnalysisRow[]> {
  const fetchSlice: FetchSliceType = async (slice) => {
    const body = await getJson(
      "/api/global-analysis-rows",
      { companyId, from: slice.from, to: slice.to, limit: ROWS_LIMIT },
      signal,
    );
    if (!Array.isArray(body) || !body.every(isRow)) {
      throw new Error("The rows response does not match the GlobalAnalysisRow type");
    }
    return body;
  };
  return collectRowsInSlices(fetchSlice, range, ROWS_LIMIT);
}
