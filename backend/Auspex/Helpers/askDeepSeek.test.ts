// Tests the single extra attempt after an unusable DeepSeek answer.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { askDeepSeek } from "./askDeepSeek.ts";

const answer = (content: string): Response => Response.json({
  choices: [{
    finish_reason: "stop",
    message: {
      content,
      server_tool_calls: [{ calls: [{ type: "deepseek_web_search", status: "completed", action: { type: "search" } }] }],
    },
  }],
});

async function ask(contents: string[]): Promise<{ calls: number; value: Promise<unknown> }> {
  let calls = 0;
  mock.method(globalThis, "fetch", async () => answer(contents[calls++]));
  const value = askDeepSeek("key", "prompt", parsed => parsed.n);
  await value.catch(() => {});
  mock.restoreAll();
  return { calls, value };
}

test("asks again once after an unusable answer", async () => {
  const good = await ask(["no object", '{"n":1}']);
  assert.equal(good.calls, 2);
  assert.equal(await good.value, 1);
  const bad = await ask(["no object", "still none", '{"n":1}']);
  assert.equal(bad.calls, 2);
  await assert.rejects(bad.value);
});
