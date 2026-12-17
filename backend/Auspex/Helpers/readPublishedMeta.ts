// Reads the publication date a web page declares about itself, from its meta tag or its JSON-LD data.
import { isRecord } from "../../Shared/Helpers/valueChecks.ts";
import { readPublishedAt, type PublishedAt } from "./readPublishedAt.ts";

// JSON-LD is one object, a list of objects, or an object holding a list under @graph.
function declaredDates(data: unknown): unknown[] {
  if (Array.isArray(data)) return data.flatMap(declaredDates);
  if (!isRecord(data)) return [];
  return [data.datePublished, ...declaredDates(data["@graph"])];
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Returns null when the page declares no valid date. Never throws. */
export function readPublishedMeta(document: Document, now: number = Date.now()): PublishedAt | null {
  const candidates: unknown[] = [
    document.querySelector('meta[property="article:published_time"]')?.getAttribute("content"),
    ...[...document.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap(script => declaredDates(parseJson(script.textContent ?? ""))),
  ];
  for (const value of candidates) {
    const published = readPublishedAt(value, now);
    if (published) return published;
  }
  return null;
}
