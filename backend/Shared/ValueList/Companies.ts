// Lists the Nasdaq companies Inquisitor researches and tracks.
import type { Company } from "../types/CompanyTypes.ts";

export const COMPANIES: ReadonlyArray<Company> = [
  {
    companyId: "anthropic",
    name: "Anthropic",
    ticker: "ANT",
    exchange: "XNAS",
    sector: "nasdaq-ai",
  },
  {
    companyId: "coreweave",
    name: "CoreWeave",
    ticker: "CRWV",
    exchange: "XNAS",
    sector: "nasdaq-ai",
  },
  {
    companyId: "nebius",
    name: "Nebius Group",
    ticker: "NBIS",
    exchange: "XNAS",
    sector: "nasdaq-ai",
  },
  {
    companyId: "alphabet",
    name: "Alphabet",
    ticker: "GOOGL",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "amazon",
    name: "Amazon",
    ticker: "AMZN",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "amd",
    name: "Advanced Micro Devices",
    ticker: "AMD",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "apple",
    name: "Apple",
    ticker: "AAPL",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "broadcom",
    name: "Broadcom",
    ticker: "AVGO",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "meta-platforms",
    name: "Meta Platforms",
    ticker: "META",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "micron-technology",
    name: "Micron Technology",
    ticker: "MU",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "microsoft",
    name: "Microsoft",
    ticker: "MSFT",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
  {
    companyId: "nvidia",
    name: "NVIDIA",
    ticker: "NVDA",
    exchange: "XNAS",
    sector: "nasdaq-it",
  },
];
