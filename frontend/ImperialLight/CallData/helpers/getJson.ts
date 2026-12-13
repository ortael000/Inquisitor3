// Sends one GET request to the API and returns its JSON body as unchecked data.
import buildApiUrl from "../../config/api.ts";

/** Throws an Error with the API's own message when the status is not 2xx. */
export default async function getJson(
  path: string,
  params: Record<string, string | number> = {},
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(buildApiUrl(path, params), { signal });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
        ? body.error
        : `HTTP ${response.status}`;
    throw new Error(message);
  }
  return body;
}
