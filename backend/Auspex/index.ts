// Exposes predefined Auspex analysis runners for The Emperor.
import type { AnalysisRunner, SentimentResult } from "../Shared/types/AnalysisResultTypes.ts";
import { runSentimentBatch } from "./GlobalFunctions/runSentimentBatch.ts";

export const runNasdaqAiSentiment: AnalysisRunner<SentimentResult> =
  () => runSentimentBatch("nasdaq-ai", "nasdaq-ai.sentiment");

export const runNasdaqItSentiment: AnalysisRunner<SentimentResult> =
  () => runSentimentBatch("nasdaq-it", "nasdaq-it.sentiment");
