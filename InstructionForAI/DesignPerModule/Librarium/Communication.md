# Communication (Librarium)

Status: Built · Scope: sentiment results · Design validated by the owner (recorded 2026-12-06) · Workbook ID: LIB-03 · Folder: `backend/Librarium/Communication/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions to write records and read them back with filters, such as company, date range, or prompt. They accept and return GlobalType types, never raw database rows.

## Inputs, outputs, and types

- `saveSentimentResult(databasePath: string, result: SentimentResult): void` takes one complete assessment.
- `findSentimentResults(databasePath: string, filters: SentimentResultFilters): SentimentResult[]` requires a start (`from`) and an end (`to`) and accepts the other optional filters defined in [Shared](../Shared/GlobalType.md#analysis-result-types).

## Logic and behavior

Call initialization before using these functions. Writes use a transaction. A repeated identical result succeeds without inserting another row. A different payload at the same primary key throws and preserves the original. Reads reject an invalid timestamp or a start that is not earlier than the end. They combine the date range and any other supplied filters with AND, order by newest run first, and return an empty array when nothing matches. A range wider than the stored data returns the results that exist. Ties are ordered by the remaining primary key fields. Reads check every returned row: nonblank text fields, a sector from `SECTORS`, the `sentiment` analysis type, a valid UTC run time, a positive whole-number window, an allowed sentiment, and a nonnegative whole-number source count. The first invalid row stops the read with an error naming its company, run time, and window, and what is wrong, for example `Invalid stored result (nvidia, 2026-12-06T10:00:00.000Z, 3 days): unknown sector "banking".` Every connection waits up to 5 seconds when another connection holds the file, instead of failing at once. Both functions close their connection before returning.

## Dependencies

- Reads and writes: The Database (LIB-01).
- Uses: GlobalType (SHR-01) and Value List (SHR-02), whose `SECTORS` list checks the sector of each stored row.
- Called by: The Emperor MainApp (EMP-01) and Scripts (EMP-02).

## Verification

Verify rationale, prompt ID, and model round-tripping, the prompt ID filter, persistence after reopening, distinct 3-day and 14-day results, inclusive start and exclusive end filters, and both duplicate-write cases. Verify that a missing or invalid start or end, or a start not earlier than the end, is rejected, and that a range wider than the stored data returns the stored results. Verify that a stored row with an unknown sector or another invalid field stops the read with a message naming the row.

## Open decisions

- Define market-data operations when its shared record is approved.