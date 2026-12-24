// Tests the schedule runner with fake steps and a fake clock, and the step starter with real short processes.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { mock, test } from "node:test";
import { runSchedule, runScheduleStep, SCHEDULE_STEPS, type ScheduleStep } from "../runSchedule.ts";

const utc = (time: string): number => Date.parse(`2026-12-24T${time}Z`);
const label = (step: ScheduleStep): string => step.slice(2).join(" ");

test("runs the morning steps in order and the midday steps without basic sentiment", async () => {
  mock.method(console, "log", () => {});
  try {
    for (const name of ["morning", "midday"] as const) {
      const started: string[] = [];
      const results = await runSchedule(name, {
        runStep: async step => { started.push(label(step)); return 0; },
        now: () => utc("12:30:00"),
      });
      assert.deepEqual(started, SCHEDULE_STEPS[name].map(label));
      assert.ok(results.every(result => result.outcome === "ok"));
    }
    assert.ok(SCHEDULE_STEPS.morning.some(step => step.includes("run:sentiment-basic")));
    assert.ok(!SCHEDULE_STEPS.midday.some(step => step.includes("run:sentiment-basic")));
    assert.equal(label(SCHEDULE_STEPS.morning.at(-1)!), "run:market-sentiment-data");
  } finally {
    mock.restoreAll();
  }
});

test("runs the next steps after a failed step, and reports a step that could not start as failed", async () => {
  mock.method(console, "log", () => {});
  try {
    const codes = [0, 1, null, 0, 0];
    const started: string[] = [];
    const results = await runSchedule("morning", {
      runStep: async step => { started.push(label(step)); return codes[started.length - 1]!; },
      now: () => utc("12:30:00"),
    });
    assert.equal(started.length, SCHEDULE_STEPS.morning.length);
    assert.deepEqual(results.map(result => result.outcome), ["ok", "failed", "failed", "ok", "ok"]);
  } finally {
    mock.restoreAll();
  }
});

test("a morning run stops at 06:00 UTC: the running step is aborted and the later ones are skipped", async () => {
  mock.method(console, "log", () => {});
  try {
    let clock = utc("05:59:59.900");
    // A time limit alone does not keep the process alive, but a running step does.
    const keepAlive = setTimeout(() => {}, 5_000);
    const signals: (AbortSignal | undefined)[] = [];
    const results = await runSchedule("morning", {
      runStep: async (_step, signal) => {
        signals.push(signal);
        if (signals.length > 1) return 0;
        // The first step runs until its signal aborts, as a step that is still running at 06:00 would.
        await new Promise(resolve => signal?.addEventListener("abort", resolve, { once: true }));
        clock = utc("06:00:01");
        return null;
      },
      now: () => clock,
    });
    assert.equal(signals.length, 1);
    assert.deepEqual(results.map(result => result.outcome), ["failed", "skipped", "skipped", "skipped", "skipped"]);
    clearTimeout(keepAlive);
  } finally {
    mock.restoreAll();
  }
});

test("gives no time limit to a run that starts after 06:00 UTC, or to the midday run", async () => {
  mock.method(console, "log", () => {});
  try {
    for (const [name, time] of [["morning", "09:00:00"], ["midday", "05:00:00"]] as const) {
      const signals: (AbortSignal | undefined)[] = [];
      await runSchedule(name, { runStep: async (_step, signal) => { signals.push(signal); return 0; }, now: () => utc(time) });
      assert.ok(signals.every(signal => signal === undefined));
    }
  } finally {
    mock.restoreAll();
  }
});

test("a morning run that starts before 06:00 UTC gives each step a time limit", async () => {
  mock.method(console, "log", () => {});
  try {
    const signals: (AbortSignal | undefined)[] = [];
    await runSchedule("morning", { runStep: async (_step, signal) => { signals.push(signal); return 0; }, now: () => utc("04:00:00") });
    assert.ok(signals.every(signal => signal !== undefined && !signal.aborted));
  } finally {
    mock.restoreAll();
  }
});

test("starts a program and returns its exit code", async () => {
  assert.equal(await runScheduleStep([process.execPath, "-e", "process.exit(0)"]), 0);
  assert.equal(await runScheduleStep([process.execPath, "-e", "process.exit(3)"]), 3);
  assert.equal(await runScheduleStep(["this-program-does-not-exist-inquisitor"]), null);
});

test("stops a program that runs past its time limit", async () => {
  const startedAt = Date.now();
  const code = await runScheduleStep([process.execPath, "-e", "setInterval(() => {}, 1000)"], AbortSignal.timeout(300));
  assert.notEqual(code, 0);
  assert.ok(Date.now() - startedAt < 5_000);
});

// A program that ended but was not yet collected by its parent (a zombie in a container) does not count as running.
function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  try {
    return !/^\d+ \(.*\) Z/.test(readFileSync(`/proc/${pid}/stat`, "utf8"));
  } catch {
    return true;
  }
}

async function waitUntil(condition: () => boolean, timeoutMs: number): Promise<boolean> {
  for (let waited = 0; waited < timeoutMs; waited += 50) {
    if (condition()) return true;
    await sleep(50);
  }
  return condition();
}

test("stops the programs that a step started, not only the step", { skip: process.platform === "win32" }, async () => {
  const folder = mkdtempSync(join(tmpdir(), "schedule-test-"));
  const pidFile = join(folder, "grandchild.pid");
  const grandchild = "setInterval(() => {}, 1000)";
  const step = `const { spawn } = require("node:child_process"); ` +
    `const child = spawn(process.execPath, ["-e", ${JSON.stringify(grandchild)}], { stdio: "ignore" }); ` +
    `require("node:fs").writeFileSync(${JSON.stringify(pidFile)}, String(child.pid)); setInterval(() => {}, 1000);`;
  let grandchildPid: number | undefined;
  try {
    // The time limit starts when the step is started, so the step is given time to write the pid first.
    const stopped = runScheduleStep([process.execPath, "-e", step], AbortSignal.timeout(1_500));
    assert.ok(await waitUntil(() => existsSync(pidFile) && readFileSync(pidFile, "utf8") !== "", 1_400));
    grandchildPid = Number(readFileSync(pidFile, "utf8"));
    await stopped;
    assert.ok(await waitUntil(() => !isRunning(grandchildPid!), 3_000));
  } finally {
    if (grandchildPid !== undefined && isRunning(grandchildPid)) process.kill(grandchildPid, "SIGKILL");
    rmSync(folder, { recursive: true, force: true });
  }
});
