// Tests the grouping and failure handling of the company batch, without any provider.
import assert from "node:assert/strict";
import { env } from "node:process";
import { after, mock, test } from "node:test";
import { COMPANIES } from "../../../Shared/ValueList/Companies.ts";
import { batchCompanyAnalysis } from "../batchCompanyAnalysis.ts";

env.DEEPSEEK_GROUP_SIZE = "2";
const errors: string[] = [];
mock.method(console, "error", (...parts: unknown[]) => errors.push(parts.join(" ")));
after(() => mock.restoreAll());

const items = COMPANIES.slice(0, 3).map((company, index) => ({ company, index }));
const tick = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

test("runs a group together, waits for it before the next, and keeps the input order", async () => {
  const started: number[] = [];
  const release: (() => void)[] = [];
  const handled: number[] = [];
  const running = batchCompanyAnalysis(items, async ({ index }) => {
    started.push(index);
    await new Promise<void>(resolve => { release[index] = resolve; });
    return `outcome ${index}`;
  }, (_outcome, { index }) => { handled.push(index); });
  await tick();
  assert.deepEqual(started, [0, 1]);
  release[1]();
  await tick();
  // The second item is handed over at once, and the next group still waits.
  assert.deepEqual([handled, started], [[1], [0, 1]]);
  release[0]();
  await tick();
  assert.deepEqual(started, [0, 1, 2]);
  release[2]();
  assert.deepEqual(await running, ["outcome 0", "outcome 1", "outcome 2"]);
  assert.deepEqual(handled, [1, 0, 2]);
});

test("returns a failed outcome as it is, and skips and logs a call that throws", async () => {
  errors.length = 0;
  const handled: unknown[] = [];
  const outcomes = await batchCompanyAnalysis(items, async ({ index }) => {
    if (index === 1) throw new Error("boom");
    return { ok: index !== 0 };
  }, outcome => { handled.push(outcome); });
  assert.deepEqual(outcomes, [{ ok: false }, { ok: true }]);
  assert.deepEqual(handled, outcomes);
  assert.deepEqual(errors, [`${items[1].company.companyId}: the call failed unexpectedly: boom`]);
});

test("a throwing onOutcome is logged and does not stop the run", async () => {
  errors.length = 0;
  const outcomes = await batchCompanyAnalysis(items, async ({ index }) => index, () => { throw new Error("disk full"); });
  assert.deepEqual(outcomes, [0, 1, 2]);
  assert.equal(errors.length, 3);
  assert.equal(errors[0], `${items[0].company.companyId}: the result could not be handled: disk full`);
});

test("an empty list makes no call", async () => {
  assert.deepEqual(await batchCompanyAnalysis([], async () => assert.fail("called")), []);
});
