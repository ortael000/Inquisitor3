// Reads the command-line options and refreshes the stored global analysis rows.
import { parseArgs } from "node:util";
import { refreshGlobalAnalysisRows } from "../../../Librarium/Communication/refreshGlobalAnalysisRows.ts";
import { initializeLibrarium } from "../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { getDatabasePath } from "../../Config/emperorConfig.ts";
import { CANDLE_OVERLAP_DAYS } from "../market/updateMarketData.ts";

try {
  const { values } = parseArgs({ options: { company: { type: "string" }, full: { type: "boolean" } } });
  const { company, full = false } = values;

  const companies = company === undefined ? COMPANIES : COMPANIES.filter(entry => entry.companyId === company);
  if (companies.length === 0) {
    const allowed = COMPANIES.map(entry => entry.companyId).join(", ");
    throw new Error(`Unknown company "${company}". Provide --company as one of: ${allowed}.`);
  }

  const databasePath = getDatabasePath();
  initializeLibrarium(databasePath);
  const rowCount = refreshGlobalAnalysisRows(databasePath, { companies, overlapDays: CANDLE_OVERLAP_DAYS, full });
  console.log(`Global analysis rows: ${rowCount} written.`);
} catch (error) {
  console.error("Global analysis rows refresh failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
