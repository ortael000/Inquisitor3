// Reads the command-line options and runs the market data update.
import { parseArgs } from "node:util";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { getDatabasePath } from "../../Config/emperorConfig.ts";
import { updateMarketData } from "./updateMarketData.ts";

try {
  const { values } = parseArgs({ options: { company: { type: "string" }, full: { type: "boolean" } } });
  const { company, full = false } = values;
  if (full && company === undefined) throw new Error("--full requires --company <companyId>.");

  const companies = company === undefined ? COMPANIES : COMPANIES.filter(entry => entry.companyId === company);
  if (companies.length === 0) {
    const allowed = COMPANIES.map(entry => entry.companyId).join(", ");
    throw new Error(`Unknown company "${company}". Provide --company as one of: ${allowed}.`);
  }

  const failureCount = await updateMarketData({ databasePath: getDatabasePath(), companies, full });
  if (failureCount > 0) process.exitCode = 1;
} catch (error) {
  console.error("Market data update failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
