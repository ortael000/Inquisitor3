// Defines the shared company record for research and market data collection.
import type { Sector } from "./SectorTypes.ts";

export interface Company {
  /** Permanent Inquisitor identifier, independent of the company's name and listing. */
  companyId: string;
  name: string;
  ticker: string;
  exchange: string;
  /** Symbol Yahoo Finance uses for this listing, for example "VOW3.DE". */
  yahooSymbol: string;
  sector: Sector;
}
