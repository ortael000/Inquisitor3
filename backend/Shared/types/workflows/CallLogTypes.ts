// Defines the generic log entry written for every external call, whatever its type.
import type { CallType } from "../../ValueList/CallTypes.ts";
import type { Sector } from "../domain/SectorTypes.ts";

/** A call log entry before storage assigns its id. At least one of companyId and sector is set. */
export interface NewCallLog {
  /** UTC timestamp of the call in Date.toISOString() format. */
  runAt: string;
  callType: CallType;
  companyId: string | null;
  sector: Sector | null;
  ok: boolean;
  /** Error message when the call failed. Null otherwise. */
  errorMessage: string | null;
  /** Counters and values specific to the call type, such as CompanyNewsCollectionCallDetails. */
  details: Record<string, number | string>;
}

export interface CallLog extends NewCallLog {
  id: number;
}
