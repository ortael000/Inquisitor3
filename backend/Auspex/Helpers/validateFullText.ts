// Checks by fixed rules that a fetched text looks like the article: length, leading banner or menu, and relevance.

/** Thresholds of the rules, kept together so they can be tuned. */
const minTextLength = 800;
const minSummaryOverlap = 0.25;
/** A shorter line can be a banner or menu entry. A longer one is the first real line of the text. */
const bannerLineLength = 80;

const bannerPattern =
  /\b(cookies?|consent|accept all|reject all|skip to (main )?content|sign[ -]?in|log[ -]?in|subscribe|subscription|newsletter|privacy (policy|settings|choices|center|preferences)|manage preferences|advertisement|my account)\b|^\W*(menu|search|close)\W*$/i;

const stopWords: ReadonlySet<string> = new Set([
  "about", "after", "also", "been", "before", "being", "between", "both", "could", "does", "during", "each", "from",
  "have", "having", "into", "its", "more", "most", "other", "over", "said", "says", "same", "should", "some", "such",
  "than", "that", "their", "them", "then", "there", "these", "they", "this", "those", "through", "under", "very",
  "were", "what", "when", "where", "which", "while", "will", "with", "would", "including", "according",
]);

export interface TextCheck {
  /** The text to keep, with any leading banner removed. Null when rejected. */
  text: string | null;
  rejectReason: string | null;
  /** True when the text shares little with the summary. The text is kept. */
  flagged: boolean;
  /** Share of the summary's useful words found in the text, from 0 to 1. */
  overlap: number;
}

// Lowercase words separated by single spaces, without punctuation.
function normalize(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Length of a line without the addresses of its Markdown links.
function shownLength(line: string): number {
  return line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").trim().length;
}

// Cuts through the last banner or menu entry found among the short lines that open the text.
function removeLeadingBanner(text: string): string {
  const lines = text.split("\n");
  let cut = 0;
  for (let index = 0; index < lines.length && shownLength(lines[index]) < bannerLineLength; index++) {
    if (bannerPattern.test(lines[index])) cut = index + 1;
  }
  return lines.slice(cut).join("\n").trim();
}

function summaryOverlap(normalizedText: string, summary: string): number {
  const words = [...new Set(normalize(summary).split(" "))]
    .filter(word => /^\p{L}{4,}$/u.test(word) && !stopWords.has(word));
  if (words.length === 0) return 1;
  return words.filter(word => normalizedText.includes(word)).length / words.length;
}

export function validateFullText(
  text: string,
  item: { title: string; summaryEn: string; language: string },
): TextCheck {
  const original = text.trim();
  const cleaned = removeLeadingBanner(original);
  const normalized = normalize(cleaned);
  const overlap = summaryOverlap(normalized, item.summaryEn);
  const reject = (rejectReason: string): TextCheck => ({ text: null, rejectReason, flagged: false, overlap });

  if (cleaned.length < minTextLength) {
    if (cleaned !== original) return reject("banner without content");
    const title = normalize(item.title);
    if (!title || !normalized.includes(title)) return reject("too short without title");
  }
  // The summary is in English, so its words say nothing about a text in another language.
  const flagged = item.language.toLowerCase().startsWith("en") && overlap < minSummaryOverlap;
  return { text: cleaned, rejectReason: null, flagged, overlap };
}
