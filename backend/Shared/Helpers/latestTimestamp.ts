// Returns the latest of a list of UTC timestamps.
import { isUtcTimestamp } from "./valueChecks.ts";

/** The latest of UTC timestamps in Date.toISOString() format. Throws for an empty list or an invalid timestamp. */
export function latestTimestamp(timestamps: readonly string[]): string {
  if (timestamps.length === 0) throw new RangeError("Provide at least one timestamp.");
  const invalid = timestamps.find(value => !isUtcTimestamp(value));
  if (invalid !== undefined) throw new RangeError(`Expected a UTC timestamp in YYYY-MM-DDTHH:mm:ss.sssZ format, got ${JSON.stringify(invalid)}.`);
  // The fixed format sorts as text in time order.
  return timestamps.reduce((latest, value) => (value > latest ? value : latest));
}
