# Communication (Librarium)

Status: Built for sentiment results · Workbook ID: LIB-03 · Folder: `backend/Librarium/Communication/`
Module: [Librarium](Librarium.md)

## Purpose and scope

Functions to write records and read them back with filters, such as company, date range, or prompt. They accept and return GlobalType types, never raw database rows.

## Inputs, outputs, and types

- `saveSentimentResult(databasePath: string, result: SentimentResult): void` takes one complete assessment.
- `findSentimentResults(databasePath: string, filters?: SentimentResultFilters): SentimentResult[]` accepts optional filters defined in [Shared](../Shared/GlobalType.md#analysis-result-types).

## Logic and behavior

Call initialization before using these functions. Writes use a transaction. A repeated identical result succeeds without inserting another row. A different payload at the same primary key throws and preserves the original. Reads combine supplied filters with AND, order by newest run first, and return an empty array when nothing matches. Ties are ordered by the remaining primary key fields. With no filters, reads return all results. Both functions close their connection before returning.

## Dependencies

- Reads and writes: The Database (LIB-01).
- Uses: GlobalType (SHR-01).
- Called by: Inquisitor Main MainApp (MAIN-01) and Scripts (MAIN-02).

## Verification

Verify rationale round-tripping, persistence after reopening, distinct 3-day and 14-day results, inclusive start and exclusive end filters, and both duplicate-write cases.

## Open decisions

- Define market-data operations when its shared record is approved.
