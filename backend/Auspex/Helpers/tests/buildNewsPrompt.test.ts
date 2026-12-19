// Tests the news prompt text and its date checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNewsPrompt } from "../buildNewsPrompt.ts";

test("keeps the body and adds the company, inclusive bounds, and format in order", () => {
  const prompt = buildNewsPrompt("Body", "NVIDIA", "2026-12-14", "2026-12-16", "Format");
  const positions = ["Body", "Target company: NVIDIA", "from 2026-12-14 to 2026-12-16, both dates included",
    "2026-12-14T00:00:00.000Z", "2026-12-16T23:59:59.999Z", "Format"].map(text => prompt.indexOf(text));
  assert.ok(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])));
  assert.doesNotThrow(() => buildNewsPrompt("Body", "NVIDIA", "2026-12-16", "2026-12-16", "Format"));
});

test("rejects blank text, impossible dates, and a reversed range", () => {
  assert.throws(() => buildNewsPrompt(" ", "NVIDIA", "2026-12-14", "2026-12-16", "Format"), /prompt body/);
  assert.throws(() => buildNewsPrompt("Body", " ", "2026-12-14", "2026-12-16", "Format"), /company name/);
  assert.throws(() => buildNewsPrompt("Body", "NVIDIA", "2026-02-30", "2026-12-16", "Format"), /real dates/);
  assert.throws(() => buildNewsPrompt("Body", "NVIDIA", "2026-12-14", "16/12/2026", "Format"), /real dates/);
  assert.throws(() => buildNewsPrompt("Body", "NVIDIA", "2026-12-17", "2026-12-16", "Format"), /after the end/);
  assert.throws(() => buildNewsPrompt("Body", "NVIDIA", "2026-12-14", "2026-12-16", " "), /response format/);
});
