// Maps each exchange code used in the company list to the IANA time zone of that exchange.
export const EXCHANGE_TIME_ZONES: Readonly<Record<string, string>> = {
  XNAS: "America/New_York",
  XNYS: "America/New_York",
  XLON: "Europe/London",
  XETR: "Europe/Berlin",
  XAMS: "Europe/Amsterdam",
  XPAR: "Europe/Paris",
  XMIL: "Europe/Rome",
  XOSL: "Europe/Oslo",
  XSTO: "Europe/Stockholm",
};
