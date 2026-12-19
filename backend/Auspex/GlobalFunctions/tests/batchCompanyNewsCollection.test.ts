// Tests the news batch with a fake DeepSeek and fake article pages.
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import { env } from "node:process";
import { after, mock, test } from "node:test";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { batchCompanyNewsCollection } from "../batchCompanyNewsCollection.ts";

env.DEEPSEEK_API_KEY = "test-key";
mock.method(console, "log", () => {});
mock.method(dns, "lookup", async () => [{ address: "93.184.216.34", family: 4 }]);
after(() => mock.restoreAll());

const companies = ["nvidia", "amd"].map(id => COMPANIES.find(company => company.companyId === id)!);
const item = {
  title: "Title", url: "https://example.com/a?utm_source=x", publishedAt: "2026-12-15", source: "Reuters",
  sourceType: "press", summaryEn: "Summary.", language: "en", companyIds: [], sector: "nasdaq-it",
};

test("one failed company does not block the others, and a failed page fetch does not fail a company", async () => {
  mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    if (input !== "https://api.deepseek.com/chat/completions") return new Response("", { status: 404 });
    if (String(init.body).includes("Target company: Advanced Micro Devices")) return new Response("", { status: 400 });
    const items = [item, { ...item, url: "https://example.com/old", publishedAt: "2026-12-01" }, {}];
    return Response.json({
      choices: [{
        finish_reason: "stop",
        message: {
          content: JSON.stringify({ items }),
          server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
        },
      }],
    });
  });
  const [nvidia, amd] = await batchCompanyNewsCollection(companies, "2026-12-14", "2026-12-16");
  assert.ok(nvidia.ok);
  assert.deepEqual(nvidia.details, {
    dateFrom: "2026-12-14", dateTo: "2026-12-16", receivedCount: 3, rejectedTypeCount: 1, rejectedDateCount: 1,
    rejectedUrlCount: 0, duplicateCount: 0, insertedCount: 0, fullTextMissingCount: 1, dateMismatchCount: 0, textFlaggedCount: 0,
  });
  assert.equal(nvidia.items[0].normalizedUrl, "https://example.com/a");
  assert.equal(nvidia.items[0].queriedCompanyId, "nvidia");
  assert.equal(nvidia.items[0].fetchStatus, "not_found");
  assert.equal(amd.ok, false);
  assert.match(amd.errorMessage ?? "", /HTTP 400/);
  assert.deepEqual(amd.items, []);
});

test("rejects a bad date range before any call", async () => {
  const fake = mock.method(globalThis, "fetch", async () => new Response(""));
  await assert.rejects(batchCompanyNewsCollection(companies, "2026-12-16", "2026-12-14"), /after the end/);
  assert.equal(fake.mock.callCount(), 0);
});

test("prefers the page date, counts large differences, and checks the window again", async () => {
  const meta = (date: string): Response => new Response(
    `<html><head><meta property="article:published_time" content="${date}"></head><body><article><p>` +
      `${"The company reported higher revenue. ".repeat(30)}</p></article></body></html>`,
    { headers: { "content-type": "text/html" } },
  );
  const pageDates: Record<string, string> = {
    "/near": "2026-12-14T08:00:00Z", "/far": "2026-12-14T01:00:00+01:00", "/outside": "2026-12-01",
  };
  const paths = [...Object.keys(pageDates), "/fetched"];
  mock.method(globalThis, "fetch", async (input: string) => {
    if (input === "https://api.deepseek.com/v1/tools/fetch") return Response.json({ content: "Text. ".repeat(200) });
    if (input !== "https://api.deepseek.com/chat/completions") {
      const date = pageDates[new URL(input).pathname];
      return date ? meta(date) : new Response("", { status: 500 });
    }
    const items = paths.map(path => ({ ...item, url: `https://example.com${path}`, publishedAt: "2026-12-15" }));
    items.push({ ...item, url: "https://example.com/two-days", publishedAt: "2026-12-16" });
    pageDates["/two-days"] = "2026-12-14";
    return Response.json({
      choices: [{
        finish_reason: "stop",
        message: {
          content: JSON.stringify({ items }),
          server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
        },
      }],
    });
  });
  const [nvidia] = await batchCompanyNewsCollection(companies.slice(0, 1), "2026-12-14", "2026-12-16");
  assert.deepEqual(nvidia.items.map(entry => [new URL(entry.url).pathname, entry.publishedAt, entry.publishedPrecision]), [
    ["/near", "2026-12-14T08:00:00.000Z", "minute"],
    ["/far", "2026-12-14T00:00:00.000Z", "minute"],
    ["/fetched", "2026-12-15T12:00:00.000Z", "day"],
    ["/two-days", "2026-12-14T12:00:00.000Z", "day"],
  ]);
  // /near is one day away. /outside and /two-days are more than one day away, /far is one day by date.
  assert.equal(nvidia.details.dateMismatchCount, 2);
  // The summary "Summary." appears in none of the page texts, so the three directly read pages and the fetched one are doubtful.
  assert.equal(nvidia.details.textFlaggedCount, nvidia.items.length);
  assert.deepEqual(nvidia.flaggedTexts.map(flagged => flagged.url).sort(), nvidia.items.map(entry => entry.normalizedUrl).sort());
  assert.equal(nvidia.details.rejectedDateCount, 1);
});

test("hands each company over as soon as it is done, and a failing handler does not stop the others", async () => {
  let release = (): void => {};
  const firstHandled = new Promise<void>(resolve => { release = resolve; });
  mock.method(console, "error", () => {});
  mock.method(globalThis, "fetch", async (_input: string, init: RequestInit) => {
    // The second company answers only after the first has been handed over.
    if (String(init.body).includes("Target company: Advanced Micro Devices")) await firstHandled;
    return new Response("", { status: 400 });
  });
  const handled: string[] = [];
  const returned = await batchCompanyNewsCollection(companies, "2026-12-14", "2026-12-16", collection => {
    handled.push(collection.companyId);
    release();
    throw new Error("disk full");
  });
  assert.deepEqual(handled, ["nvidia", "amd"]);
  assert.deepEqual(returned, []);
});
