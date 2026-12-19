// Tests recording calls in the call log on a temporary database file.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import type { NewCallLog } from "../../../Shared/types/workflows/CallLogTypes.ts";
import { initializeLibrarium } from "../../DatabaseInit/InitializeLibrarium.ts";
import { saveCallLog } from "../CallLog.ts";

const folder = mkdtempSync(join(tmpdir(), "call-log-test-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const log: NewCallLog = {
  runAt: "2026-12-16T10:00:00.000Z", callType: "company-news-collection", companyId: "nvidia", sector: "nasdaq-ai", ok: false,
  errorMessage: "Failed.", details: { dateFrom: "2026-12-14", receivedCount: 0 },
};

test("stores each call as its own row with its details as JSON", () => {
  const path = join(folder, "log.sqlite");
  initializeLibrarium(path);
  assert.equal(saveCallLog(path, log), 1);
  assert.equal(saveCallLog(path, log), 2);
  const database = new DatabaseSync(path);
  const row = database.prepare("SELECT ok, errorMessage, details FROM call_log_table WHERE id = 1").get();
  database.close();
  assert.deepEqual({ ...row }, { ok: 0, errorMessage: "Failed.", details: JSON.stringify(log.details) });
  assert.throws(() => saveCallLog(path, { ...log, companyId: null, sector: null }));
});
