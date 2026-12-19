// Tests the daily news sentiment prompt text and its input checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CompanySentimentNewsInput } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import type { NewsItemStored } from "../../../Shared/types/news/NewsTypes.ts";
import { MAX_ARTICLE_CHARS } from "../../../Shared/ValueList/DailyNewsLimits.ts";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { buildDailyNewsPrompt } from "../buildDailyNewsPrompt.ts";

const article = (title: string, fullText: string | null): NewsItemStored => ({
  id: 1, title, url: `https://example.com/${title}`, normalizedUrl: `https://example.com/${title}`,
  publishedAt: "2026-12-15T09:00:00.000Z", publishedPrecision: "minute", source: "Reuters", sourceType: "press",
  summaryEn: `Summary of ${title}.`, language: "en", companyIds: ["nvidia"], sector: "nasdaq-it",
  queriedCompanyId: "nvidia", fullText, fetchStatus: "direct", fetchError: null, collectedAt: "2026-12-16T10:00:00.000Z",
});
const input: CompanySentimentNewsInput = {
  company: COMPANIES.find(company => company.companyId === "nvidia")!,
  day: "2026-12-15",
  articles: [article("one", "Full text one."), article("two", null)],
};

test("puts the common block, sector part, score and answer, company and day, then the articles in order", () => {
  const prompt = buildDailyNewsPrompt("SECTOR: Test\nLOOK FOR: things.", input);
  const positions = ["You are an equity analyst.", "NVIDIA, published on one UTC day (2026-12-15)", "QUESTION",
    "SOURCES (each article has a source type)", "METHOD\n1. List the key facts", "SECTOR: Test\nLOOK FOR: things.", "SCORE\n-2 very pessimistic",
    "ANSWER\nWrite the rationale in English, even if the articles are in another language.\nReturn only JSON: {\"score\": -2|-1|0|1|2, \"rationale\": \"2-3 sentences in English", "Target company: NVIDIA\nUTC day: 2026-12-15",
    "Article 1", "text: Full text one.", "Article 2", "text: Summary of two."].map(text => prompt.indexOf(text));
  assert.ok(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])), String(positions));
  assert.ok(prompt.includes("sourceType: press") && prompt.includes("source: Reuters") &&
    prompt.includes("publishedAt: 2026-12-15T09:00:00.000Z") && prompt.includes("url: https://example.com/one"));
  assert.ok(!prompt.includes("sourceCount"));
});

test("cuts an article text longer than the limit and marks it", () => {
  const long = "x".repeat(MAX_ARTICLE_CHARS + 5);
  const prompt = buildDailyNewsPrompt("Body", { ...input, articles: [article("one", long), article("two", "y".repeat(MAX_ARTICLE_CHARS))] });
  assert.ok(prompt.includes(`text: ${"x".repeat(MAX_ARTICLE_CHARS)} [truncated]`));
  assert.ok(!prompt.includes("x".repeat(MAX_ARTICLE_CHARS + 1)));
  assert.ok(prompt.includes(`text: ${"y".repeat(MAX_ARTICLE_CHARS)}\n`) || prompt.endsWith("y".repeat(MAX_ARTICLE_CHARS)));
});

test("rejects a blank body or company name, a bad day, and no articles", () => {
  assert.throws(() => buildDailyNewsPrompt(" ", input), /prompt body/);
  assert.throws(() => buildDailyNewsPrompt("Body", { ...input, company: { ...input.company, name: " " } }), /company name/);
  assert.throws(() => buildDailyNewsPrompt("Body", { ...input, day: "15/12/2026" }), /real date/);
  assert.throws(() => buildDailyNewsPrompt("Body", { ...input, day: "2026-02-30" }), /real date/);
  assert.throws(() => buildDailyNewsPrompt("Body", { ...input, articles: [] }), /at least one article/);
});
