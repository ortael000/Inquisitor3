// Runs the morning or midday schedule: its npm scripts one after another, whatever happens to each step.
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

export const SCHEDULE_NAMES = ["morning", "midday"] as const;
export type ScheduleName = (typeof SCHEDULE_NAMES)[number];

/** A full command: the program, then its arguments. */
export type ScheduleStep = readonly string[];
export type ScheduleStepOutcome = "ok" | "failed" | "skipped";

export interface ScheduleStepResult {
  step: ScheduleStep;
  outcome: ScheduleStepOutcome;
  seconds: number;
}

/** Runs one step. Resolves with its exit code, or null when it was stopped or could not start. */
export type ScheduleStepRunner = (step: ScheduleStep, signal?: AbortSignal) => Promise<number | null>;

const marketCandle = ["npm", "run", "run:market-candle"];
const sentimentBasic = ["npm", "run", "run:sentiment-basic", "--", "--all"];
const newsCollection = ["npm", "run", "run:news-collection"];
const sentimentNews = ["npm", "run", "run:sentiment-news"];
const marketSentimentData = ["npm", "run", "run:market-sentiment-data"];

// Basic sentiment runs once a day, in the morning. The market sentiment data step comes last, so it sees everything new.
export const SCHEDULE_STEPS: Readonly<Record<ScheduleName, readonly ScheduleStep[]>> = {
  morning: [marketCandle, sentimentBasic, newsCollection, sentimentNews, marketSentimentData],
  midday: [marketCandle, newsCollection, sentimentNews, marketSentimentData],
};

// DeepSeek calls cost double and fail more from 06:00 UTC on weekdays, so a morning run that starts earlier stops there.
// The midday run has no limit.
const morningEndHourUtc = 6;

// A step that ignores the first stop signal is killed after this long.
const killAfterMs = 10_000;

const secondsBetween = (fromMs: number, toMs: number): number => Math.round((toMs - fromMs) / 1000);

/** Starts the step as a program. A signal that aborts stops the step and the programs it started. */
export function runScheduleStep(step: ScheduleStep, signal?: AbortSignal): Promise<number | null> {
  return new Promise(resolve => {
    const [file, ...args] = step;
    const windows = process.platform === "win32";
    // npm is a .cmd file on Windows, which needs a shell. A new process group lets one signal stop the whole step.
    const child = spawn(file!, args, { stdio: "inherit", detached: !windows, shell: windows && file === "npm" });
    const sendToStep = (stopSignal: NodeJS.Signals): void => {
      try {
        if (windows || child.pid === undefined) child.kill(stopSignal);
        else process.kill(-child.pid, stopSignal);
      } catch {
        // The step already ended.
      }
    };
    let killTimer: NodeJS.Timeout | undefined;
    const stop = (): void => {
      sendToStep("SIGTERM");
      killTimer = setTimeout(() => sendToStep("SIGKILL"), killAfterMs);
    };
    const finish = (code: number | null): void => {
      clearTimeout(killTimer);
      signal?.removeEventListener("abort", stop);
      resolve(code);
    };
    if (signal?.aborted) stop();
    else signal?.addEventListener("abort", stop, { once: true });
    child.on("error", () => finish(null));
    child.on("close", code => finish(code));
  });
}

/** Runs every step of the schedule, in order. A failed step never stops the next ones. */
export async function runSchedule(
  name: ScheduleName,
  { runStep = runScheduleStep, now = Date.now }: { runStep?: ScheduleStepRunner; now?: () => number } = {},
): Promise<ScheduleStepResult[]> {
  const startedAtMs = now();
  const day = new Date(startedAtMs);
  const endAtMs = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), morningEndHourUtc);
  const limited = name === "morning" && startedAtMs < endAtMs;

  const results: ScheduleStepResult[] = [];
  for (const step of SCHEDULE_STEPS[name]) {
    const label = step.slice(2).join(" ");
    const stepStartedAtMs = now();
    let outcome: ScheduleStepOutcome = "skipped";
    if (!limited || stepStartedAtMs < endAtMs) {
      console.log(`[schedule ${name}] ${label}: started`);
      const code = await runStep(step, limited ? AbortSignal.timeout(endAtMs - stepStartedAtMs) : undefined);
      outcome = code === 0 ? "ok" : "failed";
    }
    const seconds = secondsBetween(stepStartedAtMs, now());
    results.push({ step, outcome, seconds });
    console.log(`[schedule ${name}] ${label}: ${outcome} (${seconds} s)`);
  }

  const count = (outcome: ScheduleStepOutcome): number => results.filter(result => result.outcome === outcome).length;
  console.log(`Schedule ${name}: ${count("ok")} ok, ${count("failed")} failed, ${count("skipped")} skipped.`);
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: { name: { type: "string" } } });
    const name = SCHEDULE_NAMES.find(value => value === values.name);
    if (!name) throw new Error(`Provide --name as one of: ${SCHEDULE_NAMES.join(", ")}.`);
    const results = await runSchedule(name);
    if (results.some(result => result.outcome !== "ok")) process.exitCode = 1;
  } catch (error) {
    console.error("Schedule run failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
