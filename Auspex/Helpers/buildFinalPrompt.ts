// Assembles a research prompt for one company and one relative time window.
export function buildFinalPrompt(
  rawPrompt: string,
  companyName: string,
  windowDays: number,
  responseFormat: string,
): string {
  if (!rawPrompt.trim()) throw new Error("The prompt body must not be blank.");
  if (!companyName.trim()) throw new Error("The company name must not be blank.");
  if (!Number.isSafeInteger(windowDays) || windowDays <= 0) {
    throw new Error("The search window must be a positive whole number of days.");
  }
  if (!responseFormat.trim()) throw new Error("The response format must not be blank.");

  const dayUnit = windowDays === 1 ? "day" : "days";
  return [
    rawPrompt,
    `Target company: ${companyName}`,
    `Use information published within the last ${windowDays} ${dayUnit}, up to the time of this request.`,
    responseFormat,
  ].join("\n\n");
}
