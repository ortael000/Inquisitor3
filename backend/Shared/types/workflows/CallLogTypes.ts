// Defines the generic log entry written for every external call, whatever its type.
import { CALL_TYPES } from "../../ValueList/CallTypes.ts";
import { SECTORS } from "../../ValueList/Sectors.ts";
import type { TableColumn, TableRow } from "../domain/TableColumnTypes.ts";

/** The columns of the call log, the single source for its types and Librarium's table. */
export const CALL_LOG_COLUMNS = {
  id: { type: "INTEGER", isId: true },
  /** UTC timestamp of the call in Date.toISOString() format. */
  runAt: { type: "TEXT" },
  callType: { type: "TEXT", values: CALL_TYPES },
  companyId: { type: "TEXT", nullable: true },
  sector: { type: "TEXT", nullable: true, values: SECTORS },
  ok: { type: "INTEGER", isBoolean: true },
  /** Error message when the call failed. Null otherwise. */
  errorMessage: { type: "TEXT", nullable: true },
  /** Counters and values specific to the call type, such as CompanyNewsCollectionCallDetails. */
  details: { type: "TEXT", jsonObject: true } as TableColumn & { valueType: Record<string, number | string> },
} as const satisfies Record<string, TableColumn>;

export type CallLog = TableRow<typeof CALL_LOG_COLUMNS>;

/** A call log entry before storage assigns its id. At least one of companyId and sector is set. */
export type NewCallLog = Omit<CallLog, "id">;
