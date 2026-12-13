// Assembles a research prompt for one company and one time window ending at the run time.
import { isPositiveWholeNumber, isUtcTimestamp } from "../../Shared/Helpers/valueChecks.ts";

const dayMs = 86_400_000;

export function buildFinalPrompt(
  rawPrompt: string,
  companyName: string,
  windowDays: number,
  runAt: string,
  responseFormat: string,
): string {
  if (!rawPrompt.trim()) throw new Error("The prompt body must not be blank.");
  if (!companyName.trim()) throw new Error("The company name must not be blank.");
  if (!isPositiveWholeNumber(windowDays)) {
    throw new Error("The search window must be a positive whole number of days.");
  }
  if (!isUtcTimestamp(runAt)) {
    throw new Error("The run time must be a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format.");
  }
  const end = new Date(runAt);
  const start = new Date(end.getTime() - windowDays * dayMs);
  if (!Number.isFinite(start.getTime())) throw new Error("The search window cannot be represented as UTC dates.");
  if (!responseFormat.trim()) throw new Error("The response format must not be blank.");

  const dayUnit = windowDays === 1 ? "day" : "days";
  const windowSection = [
    `Use information published within the last ${windowDays} ${dayUnit}, up to the time of this request.`,
    `The current UTC time is ${runAt}. The search window starts at ${start.toISOString()} and ends at ${runAt}.` +
      " Use only developments first made public within these bounds.",
  ].join("\n");
  return [rawPrompt, `Target company: ${companyName}`, windowSection, responseFormat].join("\n\n");
}
