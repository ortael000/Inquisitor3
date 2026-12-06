# Global functions (Auspex)

Status: In design · Workbook ID: AUS-02 · Proposed folder: `backend/Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Run a call function with a given prompt and time window for each company in a list. Public entry point of the module.

## Inputs, outputs, and types

- **Input** includes a prompt identifier (`<sector>.<analysisType>`), `windowDays: number`, and a list of [`Company` records](../Shared/GlobalType.md#company).
- **Output:** a `RunResult<SentimentResult>` ([GlobalType](../Shared/GlobalType.md)): `{ results: SentimentResult[]; failures: RunFailure[] }`.

## Logic and behavior

1. Before the first company, check once that the DeepSeek API key is configured. If it is missing, stop the whole run with one clear error instead of recording a failure per company.
2. For each company in the list, run the DeepSeek call function with the prompt identifier and the time window.
3. Add each complete valid result to `results`, including its rationale.
4. If the call function reports a failure, add the company to `failures` with the reason and continue with the next company. Exception: if DeepSeek rejects the key (HTTP 401) or reports no credit (HTTP 402), stop the whole run with one clear error, because every remaining company would fail the same way. In these stop cases the function throws instead of returning a run result.
5. Return the run result. Inquisitor Main stores the results in Librarium.

## Dependencies

- Calls: Call functions (AUS-01).
- Uses: GlobalType (SHR-01).
- Called by: Scripts (MAIN-02), which pass the companies and run each prompt with a 3-day and a 14-day window.

## Verification

Open.

## Open decisions

- How the provider is selected once a second provider exists. Until then, the DeepSeek call function is used.
- How the call function tells this function that a failure was HTTP 401 or 402. Today the failure carries only a text reason.
