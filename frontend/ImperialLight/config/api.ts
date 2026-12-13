// Builds API URLs from the one environment variable that sets the API address.

const DEV_API_URL = "http://localhost:3000";

/** VITE_API_URL wins. Without it, a dev build calls the local API and a production build uses the same origin (/api behind Caddy). */
const API_BASE_URL: string =
  (import.meta.env?.VITE_API_URL as string | undefined) ?? (import.meta.env?.DEV === true ? DEV_API_URL : "");

/** Returns the full URL of an API route with its query parameters. */
export default function buildApiUrl(path: string, params: Record<string, string | number> = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) query.set(key, String(value));
  const queryText = query.toString();
  return `${API_BASE_URL}${path}${queryText === "" ? "" : `?${queryText}`}`;
}
