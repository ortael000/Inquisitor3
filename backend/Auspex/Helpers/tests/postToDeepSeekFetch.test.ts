// Tests the DeepSeek Fetch API request and its answer checks.
import assert from "node:assert/strict";
import { env } from "node:process";
import { afterEach, mock, test } from "node:test";
import { postToDeepSeekFetch } from "../postToDeepSeekFetch.ts";

env.DEEPSEEK_API_KEY = "test-key";
afterEach(() => mock.restoreAll());

test("posts the URL with the key and returns the content", async () => {
  const fake = mock.method(globalThis, "fetch", async () => Response.json({ title: "T", content: "# Text" }));
  assert.equal(await postToDeepSeekFetch("https://example.com/a"), "# Text");
  const [url, init] = fake.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, "https://api.deepseek.com/v1/tools/fetch");
  assert.equal(init.body, '{"url":"https://example.com/a"}');
  assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-key");
});

test("throws on an HTTP error or missing content", async () => {
  mock.method(globalThis, "fetch", async () => new Response("no", { status: 500 }));
  await assert.rejects(postToDeepSeekFetch("https://example.com/a"), /HTTP 500/);
  mock.method(globalThis, "fetch", async () => Response.json({ content: " " }));
  await assert.rejects(postToDeepSeekFetch("https://example.com/a"), /no content/);
});
