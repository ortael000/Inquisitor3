// Verifies that day ranges become the correct inclusive-start, exclusive-end UTC timestamps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDateRange, buildDefaultDays } from "../buildDateRange.ts";

test("keeps the end day by sending the next midnight as the exclusive end", () => {
  assert.deepEqual(buildDateRange({ startDate: "2026-12-01", endDate: "2026-12-13" }), {
    from: "2026-12-01T00:00:00.000Z",
    to: "2026-12-14T00:00:00.000Z",
  });
});

test("accepts a single day", () => {
  assert.deepEqual(buildDateRange({ startDate: "2026-12-13", endDate: "2026-12-13" }), {
    from: "2026-12-13T00:00:00.000Z",
    to: "2026-12-14T00:00:00.000Z",
  });
});

test("rolls over month and year ends", () => {
  assert.equal(buildDateRange({ startDate: "2026-12-30", endDate: "2026-12-31" }).to, "2027-01-01T00:00:00.000Z");
});

test("rejects a start day after the end day and malformed days", () => {
  assert.throws(() => buildDateRange({ startDate: "2026-12-14", endDate: "2026-12-13" }));
  assert.throws(() => buildDateRange({ startDate: "13/12/2026", endDate: "2026-12-13" }));
});

test("defaults to 1 December 2026 and today", () => {
  assert.deepEqual(buildDefaultDays(new Date(2026, 11, 13)), { startDate: "2026-12-01", endDate: "2026-12-13" });
});

test("keeps the default range valid when today is before the fixed start day", () => {
  assert.deepEqual(buildDefaultDays(new Date(2026, 5, 10)), { startDate: "2026-06-10", endDate: "2026-06-10" });
});
