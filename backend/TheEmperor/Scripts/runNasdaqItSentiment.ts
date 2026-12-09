// Runs Nasdaq IT sentiment research and saves the results to Librarium.
import { fileURLToPath } from "node:url";
import { runNasdaqItSentiment } from "../../Auspex/index.ts";
import { saveSentimentResults } from "../../Librarium/Communication/SentimentResults.ts";
import { initializeLibrarium } from "../../Librarium/DatabaseInit/InitializeLibrarium.ts";

const databasePath = fileURLToPath(
  new URL("../../Librarium/Database/librarium.sqlite", import.meta.url),
);

try {
  initializeLibrarium(databasePath);
  const results = await runNasdaqItSentiment();
  saveSentimentResults(databasePath, results);
  console.log(`Nasdaq IT sentiment complete. ${results.length} results processed.`);
} catch (error) {
  console.error("Nasdaq IT sentiment failed:", error);
  process.exitCode = 1;
}
