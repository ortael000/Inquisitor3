# Global functions (Auspex)

Status: In design · Workbook ID: AUS-02 · Proposed folder: `Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Run a call function with a given prompt and time window for each company in a list. Public entry point of the module.

## Inputs, outputs, and types

- **Input** includes a prompt identifier (`<sector>.<analysisType>`), `windowDays: number`, and a list of [`Company` records](../Shared/GlobalType.md#company).
- **Output:** a `RunResult<SentimentResult>` ([GlobalType](../Shared/GlobalType.md)): `{ results: SentimentResult[]; failures: RunFailure[] }`.

## Logic and behavior

1. For each company in the list, run the DeepSeek call function with the prompt identifier and the time window.
2. Add each complete valid result to `results`, including its rationale.
3. If the call function reports a failure, add the company to `failures` with the reason and continue with the next company.
4. Return the run result. Inquisitor Main stores the results in Librarium.

## Dependencies

- Calls: Call functions (AUS-01).
- Uses: GlobalType (SHR-01).
- Called by: Scripts (MAIN-02), which pass the companies and run each prompt with a 3-day and a 14-day window.

## Verification

Open.

## Open decisions

- How the provider is selected once a second provider exists. Until then, the DeepSeek call function is used.
