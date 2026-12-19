// Tests the single retry layer: attempt count, which failures are retried, and the overall time limit.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { askDeepSeek } from "../askDeepSeek.ts";

const answer = (content: string): Response => Response.json({
  choices: [{
    finish_reason: "stop",
    message: {
      content,
      server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
    },
  }],
});
const failure = (status: number): Response => new Response("{}", { status, headers: { "retry-after": "0" } });

async function ask(responses: Response[]): Promise<{ calls: number; value: Promise<unknown> }> {
  let calls = 0;
  mock.method(globalThis, "fetch", async () => responses[calls++]);
  const value = askDeepSeek("key", "prompt", parsed => parsed.n);
  await value.catch(() => {});
  mock.restoreAll();
  return { calls, value };
}

test("retries an unusable answer, at most 3 calls in all", async () => {
  const good = await ask([answer("no object"), answer('{"n":1}')]);
  assert.equal(good.calls, 2);
  assert.equal(await good.value, 1);
  const bad = await ask([answer("no object"), answer("none"), answer("none"), answer('{"n":1}')]);
  assert.equal(bad.calls, 3);
  await assert.rejects(bad.value);
});

test("retries HTTP 429 and 5xx, at most 3 calls in all", async () => {
  const good = await ask([failure(429), answer('{"n":1}')]);
  assert.equal(good.calls, 2);
  assert.equal(await good.value, 1);
  const bad = await ask([failure(500), failure(503), failure(500), answer('{"n":1}')]);
  assert.equal(bad.calls, 3);
  await assert.rejects(bad.value, /HTTP 500/);
});

test("does not retry other HTTP errors", async () => {
  const bad = await ask([failure(400), answer('{"n":1}')]);
  assert.equal(bad.calls, 1);
  await assert.rejects(bad.value, /HTTP 400/);
});

test("stops when the overall time limit has passed", async () => {
  let calls = 0;
  mock.method(globalThis, "fetch", async () => { calls++; return failure(500); });
  let now = 0;
  mock.method(Date, "now", () => (now += 200_000));
  await assert.rejects(askDeepSeek("key", "prompt", parsed => parsed.n), /time limit/);
  mock.restoreAll();
  assert.ok(calls < 3);
});

test("without web search, sends no tools and accepts an answer with no search step", async () => {
  const fake = mock.method(globalThis, "fetch", async () => Response.json({
    choices: [{ finish_reason: "stop", message: { content: '{"n":2}' } }],
  }));
  assert.equal(await askDeepSeek("key", "prompt", parsed => parsed.n, { webSearch: false }), 2);
  const sent = JSON.parse(String((fake.mock.calls[0].arguments[1] as RequestInit).body)) as Record<string, unknown>;
  assert.equal("tools" in sent, false);
  // With the default, the tool is sent and an answer with no search is refused.
  mock.restoreAll();
  const withSearch = mock.method(globalThis, "fetch", async () => answer('{"n":1}'));
  await askDeepSeek("key", "prompt", parsed => parsed.n);
  const sentDefault = JSON.parse(String((withSearch.mock.calls[0].arguments[1] as RequestInit).body)) as Record<string, unknown>;
  assert.deepEqual(sentDefault.tools, [{ type: "deepseek_web_search" }]);
  mock.restoreAll();
  mock.method(globalThis, "fetch", async () => Response.json({
    choices: [{ finish_reason: "stop", message: { content: '{"n":2}' } }],
  }));
  await assert.rejects(askDeepSeek("key", "prompt", parsed => parsed.n), /web search/);
  mock.restoreAll();
});
