// Tests the news call with a fake DeepSeek answer.
import assert from "node:assert/strict";
import { env } from "node:process";
import { afterEach, mock, test } from "node:test";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { callCompanyNewsCollection } from "../callCompanyNewsCollection.ts";

env.DEEPSEEK_API_KEY = "test-key";
afterEach(() => mock.restoreAll());

const nvidia = COMPANIES.find(company => company.companyId === "nvidia")!;
const item = {
  title: "Title", url: "https://example.com/a", publishedAt: "2026-12-15", source: "Reuters", sourceType: "press",
  summaryEn: "Summary.", language: "en", companyIds: ["amd"], sector: "nasdaq-it",
};

test("sends the bounds and format and links the queried company to every item", async () => {
  let prompt = "";
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    prompt = (JSON.parse(String(init.body)) as { messages: { content: string }[] }).messages[0].content;
    return Response.json({
      choices: [{
        finish_reason: "stop",
        message: {
          content: JSON.stringify({ items: [item] }),
          server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
        },
      }],
    });
  });
  const outcome = await callCompanyNewsCollection("nasdaq-it.news", nvidia, "2026-12-14", "2026-12-16");
  assert.ok(outcome.ok);
  assert.deepEqual(outcome.items[0].companyIds, ["amd", "nvidia"]);
  assert.equal(outcome.rejectedTypeCount, 0);
  assert.match(prompt, /Target company: NVIDIA/i);
  assert.match(prompt, /from 2026-12-14 to 2026-12-16/);
  assert.match(prompt, /sector: always "nasdaq-it"/);
});

test("returns the company and the reason on failure", async () => {
  mock.method(globalThis, "fetch", async () => new Response("", { status: 401 }));
  const outcome = await callCompanyNewsCollection("nasdaq-it.news", nvidia, "2026-12-14", "2026-12-16");
  assert.ok(!outcome.ok);
  assert.equal(outcome.failure.companyId, "nvidia");
  assert.match(outcome.failure.reason, /HTTP 401/);
});
