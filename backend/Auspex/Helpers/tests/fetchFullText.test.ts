// Tests the full-text fetch: direct reading, status mapping, fallback, and size cap.
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import { env } from "node:process";
import { afterEach, beforeEach, mock, test } from "node:test";
import { fetchFullText } from "../fetchFullText.ts";

env.DEEPSEEK_API_KEY = "test-key";
beforeEach(() => { mock.method(dns, "lookup", async () => [{ address: "93.184.216.34", family: 4 }]); });
afterEach(() => mock.restoreAll());

const item = { title: "Data center revenue", summaryEn: "The company reported higher data center revenue.", language: "en" };
const sentence = "The company reported higher data center revenue this quarter. ";
const page = (text: string, type = "text/html; charset=utf-8"): Response => new Response(
  `<html><head><title>T</title></head><body><nav>Menu</nav><article><h1>Head</h1><p>${text}</p></article></body></html>`,
  { headers: { "content-type": type } },
);

// The direct request gets `direct`; the DeepSeek request gets `fallback`.
function fake(direct: () => Response, fallback: () => Response = () => new Response("", { status: 500 })): string[] {
  const calls: string[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL) => {
    const url = String(input);
    calls.push(url);
    return url.startsWith("https://api.deepseek.com/") ? fallback() : direct();
  });
  return calls;
}

test("reads the article directly and caps it at 50,000 characters", async () => {
  const calls = fake(() => page(sentence.repeat(20)));
  const result = await fetchFullText("https://example.com/a", item);
  assert.equal(result.fetchStatus, "direct");
  assert.equal(result.fetchError, null);
  assert.match(result.fullText ?? "", /data center revenue/);
  assert.equal(calls.length, 1);
  fake(() => page(sentence.repeat(2_000)));
  assert.equal((await fetchFullText("https://example.com/a", item)).fullText?.length, 50_000);
});

test("decodes a page in another character set", async () => {
  fake(() => new Response(Buffer.from(`<html><body><article><p>${"Très élevé. ".repeat(100)}</p></article></body></html>`,
    "latin1"), { headers: { "content-type": "text/html; charset=iso-8859-1" } }));
  assert.match((await fetchFullText("https://example.com/a", item)).fullText ?? "", /Très élevé/);
});

test("uses the DeepSeek fetch when the direct text is missing", async () => {
  fake(() => page("Short."), () => Response.json({ title: "T", content: sentence.repeat(20) }));
  const result = await fetchFullText("https://example.com/a", item);
  assert.equal(result.fetchStatus, "deepseek_fetch");
  assert.equal(result.fetchError, null);
});

test("keeps the direct reason when both requests fail", async () => {
  for (const [code, status] of [[401, "paywall"], [402, "paywall"], [403, "blocked"], [429, "blocked"], [500, "error"]] as const) {
    fake(() => new Response("", { status: code }));
    assert.deepEqual(await fetchFullText("https://example.com/a", item),
      { fullText: null, fetchStatus: status, fetchError: `HTTP ${code}` });
  }
  fake(() => page("x", "application/pdf"), () => Response.json({ content: "Too short." }));
  const pdf = await fetchFullText("https://example.com/a", item);
  assert.equal(pdf.fetchStatus, "error");
  assert.equal(pdf.fullText, null);
  mock.method(globalThis, "fetch", async () => { throw new Error("network down"); });
  assert.deepEqual(await fetchFullText("https://example.com/a", item),
    { fullText: null, fetchStatus: "error", fetchError: "network down" });
});

test("does not try the fallback for a missing page", async () => {
  for (const code of [404, 410]) {
    const calls = fake(() => new Response("", { status: code }));
    assert.equal((await fetchFullText("https://example.com/a", item)).fetchStatus, "not_found");
    assert.equal(calls.length, 1);
  }
});

const redirect = (location: string): Response => new Response(null, { status: 302, headers: { location } });

test("does not request an unsafe address, even through the DeepSeek fetch", async () => {
  const calls = fake(() => page(sentence.repeat(20)));
  for (const url of ["http://127.0.0.1:3000/api", "http://169.254.169.254/", "file:///etc/passwd"]) {
    assert.deepEqual(await fetchFullText(url, item), { fullText: null, fetchStatus: "blocked", fetchError: "unsafe url" });
  }
  assert.equal(calls.length, 0);
});

test("follows a safe redirect and stops before a private one", async () => {
  let hops = 0;
  let calls = fake(() => hops++ === 0 ? redirect("/b") : page(sentence.repeat(20)));
  assert.equal((await fetchFullText("https://example.com/a", item)).fetchStatus, "direct");
  assert.deepEqual(calls, ["https://example.com/a", "https://example.com/b"]);
  calls = fake(() => redirect("http://192.168.1.1/admin"));
  assert.equal((await fetchFullText("https://example.com/a", item)).fetchError, "unsafe url");
  assert.deepEqual(calls, ["https://example.com/a"]);
  calls = fake(() => redirect("/again"));
  assert.equal((await fetchFullText("https://example.com/a", item)).fetchError, "Too many redirects.");
  assert.equal(calls.filter(url => !url.startsWith("https://api.deepseek.com/")).length, 6);
});

test("tries the DeepSeek fetch when the direct text is rejected, and validates it too", async () => {
  const banner = () => page(`</p><p>Accept all cookies</p><p>Subscribe</p><p>${"x ".repeat(5)}`);
  const teaser = "Short teaser without the headline, but long enough to pass the floor. ".repeat(9);
  fake(() => page(teaser), () => Response.json({ content: sentence.repeat(20) }));
  assert.equal((await fetchFullText("https://example.com/a", item)).fetchStatus, "deepseek_fetch");
  fake(() => page(teaser), () => Response.json({ content: teaser }));
  assert.deepEqual(await fetchFullText("https://example.com/a", item),
    { fullText: null, fetchStatus: "error", fetchError: "invalid text: too short without title" });
  fake(banner);
  assert.equal((await fetchFullText("https://example.com/a", item)).fullText, null);
});

test("keeps a text far from its summary and says so", async () => {
  fake(() => page("The bakery sells bread and cakes to the whole neighbourhood every morning. ".repeat(20)));
  const result = await fetchFullText("https://example.com/a", item);
  assert.equal(result.fetchStatus, "direct");
  assert.ok(result.fullText);
  assert.ok((result.lowOverlap ?? 1) < 0.25);
});

test("keeps the page date when its text is rejected", async () => {
  fake(() => new Response(
    '<html><head><meta property="article:published_time" content="2026-12-15T08:30:00Z"></head><body><article><p>' +
    "Teaser without the headline. ".repeat(22) + "</p></article></body></html>",
    { headers: { "content-type": "text/html" } },
  ), () => Response.json({ content: sentence.repeat(20) }));
  const result = await fetchFullText("https://example.com/a", item);
  assert.equal(result.fetchStatus, "deepseek_fetch");
  assert.equal(result.published?.publishedAt, "2026-12-15T08:30:00.000Z");
});
