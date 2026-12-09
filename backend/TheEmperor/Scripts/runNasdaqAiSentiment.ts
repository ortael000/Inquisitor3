// Runs Nasdaq AI sentiment research and saves the results to Librarium.
import { fileURLToPath } from "node:url";
import { runNasdaqAiSentiment } from "../../Auspex/index.ts";
import { saveSentimentResults } from "../../Librarium/Communication/SentimentResults.ts";
import { initializeLibrarium } from "../../Librarium/DatabaseInit/InitializeLibrarium.ts";

const databasePath = fileURLToPath(
  new URL("../../Librarium/Database/librarium.sqlite", import.meta.url),
);

try {
  initializeLibrarium(databasePath);
  const results = await runNasdaqAiSentiment();
  saveSentimentResults(databasePath, results);
  console.log(`Nasdaq AI sentiment complete. ${results.length} results processed.`);
} catch (error) {
  console.error("Nasdaq AI sentiment failed:", error);
  process.exitCode = 1;
}
