// Assembles a news collection prompt for one company and an inclusive range of dates.
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date in YYYY-MM-DD format. */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !dayPattern.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value);
}

export function assertDateRange(dateFrom: string, dateTo: string): void {
  if (!isCalendarDate(dateFrom) || !isCalendarDate(dateTo)) {
    throw new Error("The search dates must be real dates in YYYY-MM-DD format.");
  }
  if (dateFrom > dateTo) throw new Error("The start date must not be after the end date.");
}

export function buildNewsPrompt(
  rawPrompt: string,
  companyName: string,
  dateFrom: string,
  dateTo: string,
  responseFormat: string,
): string {
  if (!rawPrompt.trim()) throw new Error("The prompt body must not be blank.");
  if (!companyName.trim()) throw new Error("The company name must not be blank.");
  assertDateRange(dateFrom, dateTo);
  if (!responseFormat.trim()) throw new Error("The response format must not be blank.");

  const windowSection = [
    `Use information published from ${dateFrom} to ${dateTo}, both dates included.`,
    `The search window starts at ${dateFrom}T00:00:00.000Z and ends at ${dateTo}T23:59:59.999Z.` +
      " Use only publications first made public within these bounds.",
  ].join("\n");
  return [rawPrompt, `Target company: ${companyName}`, windowSection, responseFormat].join("\n\n");
}
