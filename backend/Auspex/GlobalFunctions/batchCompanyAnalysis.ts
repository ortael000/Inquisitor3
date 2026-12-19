// Runs one call per item for a list of companies, a few at a time (DEEPSEEK_GROUP_SIZE, default 5).
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import { getDeepSeekGroupSize } from "../EnvVariable/deepSeekConfig.ts";

const reasonOf = (error: unknown): unknown => error instanceof Error ? error.message : error;

/**
 * Returns what callItem returned, in input order. An item whose call throws is logged and left out. onOutcome runs
 * as soon as an item is done; its error is logged. Neither stops the other items.
 */
export async function batchCompanyAnalysis<TItem extends { company: Company }, TOutcome>(
  items: readonly TItem[],
  callItem: (item: TItem) => Promise<TOutcome>,
  onOutcome?: (outcome: TOutcome, item: TItem) => void | Promise<void>,
): Promise<TOutcome[]> {
  const groupSize = getDeepSeekGroupSize();
  const outcomes: TOutcome[] = [];

  async function runItem(item: TItem): Promise<{ outcome: TOutcome } | null> {
    const { companyId } = item.company;
    let outcome: TOutcome;
    try {
      outcome = await callItem(item);
    } catch (error) {
      console.error(`${companyId}: the call failed unexpectedly:`, reasonOf(error));
      return null;
    }
    try {
      await onOutcome?.(outcome, item);
    } catch (error) {
      console.error(`${companyId}: the result could not be handled:`, reasonOf(error));
    }
    return { outcome };
  }

  for (let start = 0; start < items.length; start += groupSize) {
    // Start up to groupSize calls together and wait for the group to finish.
    const group = await Promise.all(items.slice(start, start + groupSize).map(runItem));
    for (const done of group) if (done) outcomes.push(done.outcome);
  }

  return outcomes;
}
