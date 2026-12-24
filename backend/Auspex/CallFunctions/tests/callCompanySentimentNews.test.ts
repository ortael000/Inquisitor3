// Tests the daily news call with a fake sector prompt and a fake DeepSeek answer.
import assert from "node:assert/strict";
import fsPromises from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { env } from "node:process";
import { afterEach, mock, test } from "node:test";
import type { CompanySentimentNewsInput } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { SECTORS } from "../../../Shared/ValueList/Sectors.ts";
import { loadPromptBody } from "../../Helpers/loadPromptBody.ts";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { callCompanySentimentNews, readDailyNewsAssessment } from "../callCompanySentimentNews.ts";

env.DEEPSEEK_API_KEY = "test-key";
afterEach(() => {
  mock.restoreAll();
  syncBuiltinESMExports();
});

// The sector prompt files may not exist yet, so the daily news prompt is served from memory.
const originalReadFile = fsPromises.readFile;
function fakePromptFile(): void {
  mock.method(fsPromises, "readFile", async (path: unknown, ...rest: unknown[]) =>
    String(path).endsWith("nasdaq-it.dailynews.md")
      ? "---\nsector: nasdaq-it\nanalysisType: dailynews\n---\nSector prompt body."
      : (originalReadFile as (...args: unknown[]) => Promise<unknown>)(path, ...rest));
  syncBuiltinESMExports();
}

const nvidia = COMPANIES.find(company => company.companyId === "nvidia")!;
const input: CompanySentimentNewsInput = {
  company: nvidia, day: "2026-12-15",
  articles: [{
    id: 1, title: "T", url: "https://example.com/a", normalizedUrl: "https://example.com/a",
    publishedAt: "2026-12-15T09:00:00.000Z", publishedPrecision: "minute", source: "Reuters", sourceType: "press",
    summaryEn: "Summary.", language: "en", companyIds: ["nvidia"], sector: "nasdaq-it", queriedCompanyId: "nvidia",
    fullText: null, fetchStatus: "direct", fetchError: null, collectedAt: "2026-12-16T10:00:00.000Z",
  }, {
    id: 2, title: "T2", url: "https://example.com/b", normalizedUrl: "https://example.com/b",
    publishedAt: "2026-12-15T10:00:00.000Z", publishedPrecision: "minute", source: "Reuters", sourceType: "press",
    summaryEn: "Summary 2.", language: "en", companyIds: ["nvidia"], sector: "nasdaq-it", queriedCompanyId: "nvidia",
    fullText: null, fetchStatus: "direct", fetchError: null, collectedAt: "2026-12-16T12:30:00.000Z",
  }],
};
const reply = (content: string): Response =>
  Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });

test("reads the score as a sentiment and rejects a bad score or rationale", () => {
  assert.deepEqual(readDailyNewsAssessment({ score: -2, rationale: "Bad." }), { sentiment: "very-pessimistic", rationale: "Bad." });
  assert.equal(readDailyNewsAssessment({ score: 0, rationale: "Flat." }).sentiment, "neutral");
  assert.equal(readDailyNewsAssessment({ score: 2, rationale: "Great." }).sentiment, "very-optimistic");
  for (const score of [3, -3, 1.5, "1", null, undefined]) {
    assert.throws(() => readDailyNewsAssessment({ score, rationale: "x" }), /invalid score/, String(score));
  }
  assert.throws(() => readDailyNewsAssessment({ score: 1, rationale: " " }), /rationale/);
  assert.throws(() => readDailyNewsAssessment({ score: 1 }), /rationale/);
});

test("sends the articles without web search and returns the rating", async () => {
  fakePromptFile();
  let sent: Record<string, unknown> = {};
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body)) as Record<string, unknown>;
    return reply('{"score":1,"rationale":"Positive. Clear."}');
  });
  const outcome = await callCompanySentimentNews(input);
  assert.ok(outcome.ok);
  assert.equal("tools" in sent, false);
  const prompt = (sent.messages as { content: string }[])[0].content;
  assert.ok(prompt.includes("Sector prompt body.") && prompt.includes("Target company: NVIDIA") && prompt.includes("Article 1"));
  assert.deepEqual(
    { ...outcome.result, runAt: undefined, model: undefined },
    { companyId: "nvidia", sector: "nasdaq-it", day: "2026-12-15", sentiment: "optimistic",
      rationale: "Positive. Clear.", latestCollectedAt: "2026-12-16T12:30:00.000Z", latestPublishedAt: "2026-12-15T10:00:00.000Z", articleCount: 2, provider: "deepseek", model: undefined, runAt: undefined },
  );
  assert.ok(outcome.result.model.trim() && !Number.isNaN(Date.parse(outcome.result.runAt)));
});

test("places a date-only article at its collection time or the end of its day, and never later than the run", async () => {
  fakePromptFile();
  mock.method(globalThis, "fetch", async () => reply('{"score":1,"rationale":"Positive. Clear."}'));
  const [first, second] = input.articles;
  const dateOnly = { ...first, publishedAt: "2026-12-15T12:00:00.000Z", publishedPrecision: "day" as const };
  // Collected on a later day: the end of its day.
  const past = await callCompanySentimentNews({ ...input, articles: [dateOnly, { ...second, publishedAt: "2026-12-15T10:00:00.000Z" }] });
  assert.ok(past.ok);
  assert.equal(past.result.latestPublishedAt, "2026-12-15T23:59:59.999Z");

  // Collected on its own day: its collection time, whenever the rating runs.
  const sameDay = await callCompanySentimentNews({ ...input, articles: [{ ...dateOnly, collectedAt: "2026-12-15T17:00:00.000Z" }] });
  assert.ok(sameDay.ok);
  assert.equal(sameDay.result.latestPublishedAt, "2026-12-15T17:00:00.000Z");

  // An exact time after the run is capped at the run time.
  const future = new Date(Date.now() + 3_600_000).toISOString();
  const capped = await callCompanySentimentNews({ ...input, day: future.slice(0, 10), articles: [{ ...first, publishedAt: future }] });
  assert.ok(capped.ok);
  assert.equal(capped.result.latestPublishedAt, capped.result.runAt);
});

test("returns a failure for a bad score, and for a missing sector prompt", async () => {
  fakePromptFile();
  mock.method(globalThis, "fetch", async () => reply('{"score":5,"rationale":"x"}'));
  const outcome = await callCompanySentimentNews(input);
  assert.ok(!outcome.ok);
  assert.deepEqual(outcome.failure, { companyId: "nvidia", reason: "DeepSeek returned an invalid score." });

  // A missing prompt file fails before any request.
  mock.restoreAll();
  mock.method(fsPromises, "readFile", async () => { throw new Error("missing"); });
  syncBuiltinESMExports();
  const fetchSpy = mock.method(globalThis, "fetch", async () => reply("{}"));
  const missing = await callCompanySentimentNews(input);
  assert.ok(!missing.ok);
  assert.match(missing.failure.reason, /could not be read/);
  assert.equal(fetchSpy.mock.callCount(), 0);
});

test("each sector has a prompt file the loader accepts", async () => {
  for (const sector of SECTORS) {
    const company = COMPANIES.find(entry => entry.sector === sector)!;
    const { body } = await loadPromptBody(`${sector}.dailynews`, company, "dailynews");
    assert.ok(body.startsWith("SECTOR: ") && body.includes("LOOK FOR:") && body.includes("METHOD:"), sector);
  }
});
