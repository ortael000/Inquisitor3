// Runs a predefined analysis and stores its results through the supplied Librarium function.
import { getDatabasePath } from "../../Config/emperorConfig.ts";
import { initializeLibrarium } from "../../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import type { AnalysisResult, AnalysisRunner } from "../../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";

export async function runAndSaveAnalysis<TResult extends AnalysisResult>(
  { run, save }: {
    run: AnalysisRunner<TResult>;
    save: (databasePath: string, results: readonly TResult[]) => void;
  },
): Promise<number> {
  const databasePath = getDatabasePath();
  initializeLibrarium(databasePath);
  const results = await run();
  save(databasePath, results);
  return results.length;
}
