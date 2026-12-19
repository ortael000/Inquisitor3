// Exports every stored sentiment result as CSV to the file given as argv[2], or to standard output.
import { writeFileSync } from "node:fs";
import { argv, stdout } from "node:process";
import { getDatabasePath } from "../../Config/emperorConfig.ts";
import { findCompanySentimentBasicResult } from "../../../Librarium/Communication/CompanySentimentBasicResult.ts";
import type { CompanySentimentBasicResult } from "../../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";

const columns = [
  "companyId", "sector", "analysisType", "promptId", "provider", "model", "runAt", "windowDays", "sentiment",
  "sourceCount", "rationale",
] as const satisfies ReadonlyArray<keyof CompanySentimentBasicResult>;

// Quotes a value when it holds a comma, quote, or line break.
function toCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const rows = findCompanySentimentBasicResult(getDatabasePath(), {});
const lines = [columns.join(","), ...rows.map(row => columns.map(name => toCell(row[name])).join(","))];
const csv = `${lines.join("\n")}\n`;

if (argv[2]) {
  writeFileSync(argv[2], csv);
  console.error(`Wrote ${rows.length} rows to ${argv[2]}`);
} else {
  stdout.write(csv);
}
