// Fetches a list of candle requests one by one and collects the candles and the failures.
import { setTimeout as pause } from "node:timers/promises";
import type { Candle, CandleRequest } from "../../Shared/types/domain/CandleTypes.ts";
import type { RunFailure, RunResult } from "../../Shared/types/workflows/RunResultTypes.ts";
import { fetchMarketCandle } from "../CallFunctions/fetchMarketCandle.ts";

// A short wait between calls so Yahoo does not block us for asking too fast.
const pauseMs = 400;

export async function batchMarketCandle(
  requests: readonly CandleRequest[],
  now: Date = new Date(),
): Promise<RunResult<Candle>> {
  const results: Candle[] = [];
  const failures: RunFailure[] = [];
  for (const [index, request] of requests.entries()) {
    if (index > 0) await pause(pauseMs);
    try {
      results.push(...await fetchMarketCandle(request, now));
    } catch (error) {
      // One company failing must not stop the others.
      const reason = error instanceof Error ? error.message : String(error);
      failures.push({ companyId: request.company.companyId, reason });
    }
  }
  return { results, failures };
}
