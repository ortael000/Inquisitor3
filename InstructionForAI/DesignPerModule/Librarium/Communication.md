# Communication (Librarium)

Status: Tested · Scope: sentiment results · Design validated by the owner (recorded 2026-12-06) · Workbook ID: LIB-03 · Folder: `backend/Librarium/Communication/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions to write records and read them back with filters, such as company, date range, or prompt. They accept and return GlobalType types, never raw database rows.

Each table has one file in `Communication/` for its reads and writes. [`SentimentResults.ts`](../../../backend/Librarium/Communication/SentimentResults.ts) owns the operations for `sentiment_results`.

## Inputs, outputs, and types

- `saveSentimentResult(databasePath: string, result: SentimentResult): void` takes one complete assessment.
- `saveSentimentResults(databasePath: string, results: readonly SentimentResult[]): void` takes a batch of complete assessments. An empty batch returns immediately.
- `findSentimentResults(databasePath: string, filters: SentimentResultFilters): SentimentResult[]` requires a start (`from`) and an end (`to`) and accepts the other optional filters defined in [Shared](../Shared/GlobalType.md#analysis-result-types).

## Logic and behavior

Call initialization before using these functions. Each batch write uses one transaction. A repeated identical result succeeds without inserting another row. A different payload at the same primary key throws and preserves the original. Any write failure rolls back the entire batch. The single-result function uses the same write path.

Reads reject an invalid timestamp or a start that is not earlier than the end. They combine the date range and any other supplied filters with AND, order by newest run first, and return an empty array when nothing matches. A range wider than the stored data returns the results that exist. Ties are ordered by the remaining primary key fields. Reads check every returned row: nonblank text fields, a sector from `SECTORS`, the `sentiment` analysis type, a valid UTC run time, a positive whole-number window, an allowed sentiment, and a nonnegative whole-number source count. The first invalid row stops the read with an error naming its company, run time, and window, and what is wrong, for example `Invalid stored result (nvidia, 2026-12-06T10:00:00.000Z, 3 days): unknown sector "banking".` Every connection waits up to 5 seconds when another connection holds the file, instead of failing at once. Every function closes its connection before returning.

## Dependencies

- Reads and writes: The Database (LIB-01).
- Uses: GlobalType (SHR-01) and Value List (SHR-02), whose `SECTORS` list checks the sector of each stored row.
- Planned reader: The Emperor MainApp (EMP-01).

## Verification

The batch writer passed offline SQLite checks for readback, empty input, identical retries, and rollback when a later row conflicts or fails a database constraint. The same checks verified that the single-result function preserves its duplicate handling.

On 2026-12-08, a round-trip check on the default database verified all result fields, the two sentiment windows, combined filters, date bounds, and rejection of an unknown sector in a stored row.

Verify rationale, prompt ID, and model round-tripping, the prompt ID filter, persistence after reopening, distinct 3-day and 14-day results, inclusive start and exclusive end filters, and both duplicate-write cases. Verify that a missing or invalid start or end, or a start not earlier than the end, is rejected, and that a range wider than the stored data returns the stored results. Verify that a stored row with an unknown sector or another invalid field stops the read with a message naming the row.

## Open decisions

- Define market-data operations when its shared record is approved.
