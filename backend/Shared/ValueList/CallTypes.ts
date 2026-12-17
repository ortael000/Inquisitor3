// Lists the approved kinds of external call, the single source for the CallType type and the call log.
export const CALL_TYPES = ["sentiment", "news"] as const;

export type CallType = (typeof CALL_TYPES)[number];
