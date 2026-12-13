// Runs sentiment research for the sector named by --sector and saves the results to Librarium.
import { parseArgs } from "node:util";
import { runSentimentBatch } from "../../../Auspex/index.ts";
import { saveSentimentResults } from "../../../Librarium/Communication/SentimentResults.ts";
import { SECTORS } from "../../../Shared/ValueList/Sectors.ts";
import { runAndSaveAnalysis } from "./runAndSaveAnalysis.ts";

try {
  const { values } = parseArgs({ options: { sector: { type: "string" } } });
  const sector = SECTORS.find(value => value === values.sector);
  if (!sector) throw new Error(`Provide --sector as one of: ${SECTORS.join(", ")}.`);
  const processedCount = await runAndSaveAnalysis({
    run: () => runSentimentBatch(sector),
    save: saveSentimentResults,
  });
  console.log(`${sector} sentiment complete. ${processedCount} results processed.`);
} catch (error) {
  console.error("Sector sentiment run failed:", error);
  process.exitCode = 1;
}
