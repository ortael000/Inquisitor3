// Lists the approved kinds of external call, the single source for the CallType type and the call log.
export const CALL_TYPES = ["company-sentiment-basic", "company-news-collection"] as const;

export type CallType = (typeof CALL_TYPES)[number];
