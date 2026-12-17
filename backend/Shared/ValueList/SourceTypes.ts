// Lists the approved kinds of information source, shared by every call that collects sourced content.
export const SOURCE_TYPES = [
  "company",
  "filing",
  "earnings_call",
  "regulator",
  "press",
  "trade_press",
  "newswire",
  "research",
  "analyst",
  "social_post",
  "video",
  "blog",
  "forum",
  "peer",
  "other",
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];
