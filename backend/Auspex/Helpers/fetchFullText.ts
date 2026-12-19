// Gets the full article text of one page, by a direct request first and by the DeepSeek Fetch API otherwise.
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import type { NewsItemFetchStatus } from "../../Shared/types/news/NewsTypes.ts";
import { isSafeUrl } from "./isSafeUrl.ts";
import { postToDeepSeekFetch } from "./postToDeepSeekFetch.ts";
import type { PublishedAt } from "./readPublishedAt.ts";
import { readPublishedMeta } from "./readPublishedMeta.ts";
import { validateFullText, type TextCheck } from "./validateFullText.ts";

const directTimeoutMs = 15_000;
const maxRedirects = 5;
const redirectCodes: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);
const minTextLength = 500;
const maxTextLength = 50_000;
const userAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export interface FullTextResult {
  fullText: string | null;
  fetchStatus: NewsItemFetchStatus;
  fetchError: string | null;
  /** Publication date declared by the page. Only set after a direct download. */
  published?: PublishedAt;
  /** Share of the summary's words found in the text. Only set when that share is low: the text is kept but doubtful. */
  lowOverlap?: number;
}

class DirectFetchError extends Error {
  readonly status: NewsItemFetchStatus;
  constructor(status: NewsItemFetchStatus, message: string) {
    super(message);
    this.status = status;
  }
}

class UnsafeUrlError extends DirectFetchError {
  constructor() {
    super("blocked", "unsafe url");
  }
}

function statusFromHttp(code: number): NewsItemFetchStatus {
  if (code === 401 || code === 402) return "paywall";
  if (code === 403 || code === 429) return "blocked";
  if (code === 404 || code === 410) return "not_found";
  return "error";
}

// Keeps paragraph breaks and collapses every other run of whitespace.
function tidyText(text: string): string {
  return text.replace(/[^\S\n]+/g, " ").replace(/ ?\n\s*/g, "\n").trim();
}

// Cuts at the limit without splitting a character made of two code units.
function capText(text: string): string {
  return text.slice(0, maxTextLength).replace(/[\uD800-\uDBFF]$/, "");
}

// Decodes with the page's declared character set, so accents survive on older sites.
async function readHtml(response: Response, contentType: string): Promise<string> {
  const bytes = await response.arrayBuffer();
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 2_048));
  const declared = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType) ?? /charset\s*=\s*["']?([\w-]+)/i.exec(head);
  try {
    return new TextDecoder(declared?.[1] ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

// Follows redirects one at a time, so every address is checked before it is requested.
async function requestPage(url: string): Promise<Response> {
  const signal = AbortSignal.timeout(directTimeoutMs);
  let address = url;
  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    if (!await isSafeUrl(address)) throw new UnsafeUrlError();
    const response = await fetch(address, {
      headers: { "User-Agent": userAgent, Accept: "text/html" },
      redirect: "manual",
      signal,
    });
    const location = response.headers.get("location");
    if (!redirectCodes.has(response.status) || !location) return response;
    address = new URL(location, address).href;
  }
  throw new DirectFetchError("error", "Too many redirects.");
}

async function fetchDirect(url: string): Promise<{ text: string; published: PublishedAt | null }> {
  const response = await requestPage(url);
  if (!response.ok) throw new DirectFetchError(statusFromHttp(response.status), `HTTP ${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("text/html")) {
    throw new DirectFetchError("error", `The page is not HTML (${contentType || "no content type"}).`);
  }
  const { document } = parseHTML(await readHtml(response, contentType));
  // Read before Readability, which removes the scripts and tags it has used from the document.
  const published = readPublishedMeta(document as unknown as Document);
  const text = tidyText(new Readability(document as unknown as Document).parse()?.textContent ?? "");
  if (text.length < minTextLength) throw new DirectFetchError("error", "No article text was found in the page.");
  return { text, published };
}

function accepted(check: TextCheck, fetchStatus: NewsItemFetchStatus): FullTextResult | undefined {
  if (check.text === null) return undefined;
  return {
    fullText: capText(check.text), fetchStatus, fetchError: null,
    ...(check.flagged ? { lowOverlap: check.overlap } : {}),
  };
}

/** Never throws: a page that cannot be read gives a null text with the reason of the direct request. */
export async function fetchFullText(url: string, item: { title: string; summaryEn: string; language: string }): Promise<FullTextResult> {
  let status: NewsItemFetchStatus = "error";
  let message: string;
  // The page's own date stays valid when its text is rejected.
  let pageDate: { published?: PublishedAt } = {};
  try {
    const { text, published } = await fetchDirect(url);
    if (published) pageDate = { published };
    const check = validateFullText(text, item);
    const result = accepted(check, "direct");
    if (result) return { ...result, ...pageDate };
    throw new DirectFetchError("error", `invalid text: ${check.rejectReason}`);
  } catch (error) {
    // A refused address is not passed to the DeepSeek fetch either.
    if (error instanceof UnsafeUrlError) return { fullText: null, fetchStatus: error.status, fetchError: error.message };
    if (error instanceof DirectFetchError) status = error.status;
    message = error instanceof Error ? error.message : "The page request failed.";
  }
  // A page that does not exist is often an invented address, so it is not requested again.
  if (status !== "not_found") {
    try {
      const text = tidyText(await postToDeepSeekFetch(url));
      // The same minimum as above, so a short error or consent page is not stored as an article.
      if (text.length >= minTextLength) {
        const result = accepted(validateFullText(text, item), "deepseek_fetch");
        if (result) return { ...result, ...pageDate };
      }
    } catch {
      // Keep the reason of the direct request.
    }
  }
  return { fullText: null, fetchStatus: status, fetchError: message, ...pageDate };
}
