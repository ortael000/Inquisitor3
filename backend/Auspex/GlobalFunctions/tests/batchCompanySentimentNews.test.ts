// Tests the daily news batch with a fake sector prompt and a fake DeepSeek.
import assert from "node:assert/strict";
import fsPromises from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { env } from "node:process";
import { after, mock, test } from "node:test";
import type { CompanySentimentNewsInput } from "../../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { batchCompanySentimentNews } from "../batchCompanySentimentNews.ts";

env.DEEPSEEK_API_KEY = "test-key";
env.DEEPSEEK_GROUP_SIZE = "2";
const errors: string[] = [];
mock.method(console, "error", (message: string) => errors.push(message));
const originalReadFile = fsPromises.readFile;
mock.method(fsPromises, "readFile", async (path: unknown, ...rest: unknown[]) =>
  String(path).endsWith("nasdaq-it.dailynews.md")
    ? "---\nsector: nasdaq-it\nanalysisType: dailynews\n---\nSector prompt body."
    : (originalReadFile as (...args: unknown[]) => Promise<unknown>)(path, ...rest));
syncBuiltinESMExports();
after(() => {
  mock.restoreAll();
  syncBuiltinESMExports();
});

const input = (companyId: string, day: string): CompanySentimentNewsInput => ({
  company: COMPANIES.find(company => company.companyId === companyId)!,
  day,
  articles: [{
    id: 1, title: "T", url: "https://example.com/a", normalizedUrl: "https://example.com/a",
    publishedAt: `${day}T09:00:00.000Z`, publishedPrecision: "minute", source: "Reuters", sourceType: "press",
    summaryEn: "Summary.", language: "en", companyIds: [companyId], sector: "nasdaq-it", queriedCompanyId: companyId,
    fullText: null, fetchStatus: "direct", fetchError: null, collectedAt: "2026-12-16T10:00:00.000Z",
  }],
});

test("rates every company-day, and a failed one is logged and skipped", async () => {
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const prompt = String(init.body);
    if (prompt.includes("Target company: Advanced Micro Devices")) return new Response("", { status: 400 });
    return Response.json({
      choices: [{ finish_reason: "stop", message: { content: '{"score":-1,"rationale":"Weak. Cautious."}' } }],
    });
  });
  const results = await batchCompanySentimentNews([
    input("nvidia", "2026-12-14"), input("amd", "2026-12-14"), input("nvidia", "2026-12-15"),
  ]);
  assert.deepEqual(results.map(result => [result.companyId, result.day, result.sentiment, result.articleCount]),
    [["nvidia", "2026-12-14", "pessimistic", 1], ["nvidia", "2026-12-15", "pessimistic", 1]]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^amd, 2026-12-14 failed/);
  assert.deepEqual(await batchCompanySentimentNews([]), []);
});
