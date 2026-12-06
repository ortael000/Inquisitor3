# Global functions (Auspex)

Status: In design · Workbook ID: AUS-02 · Proposed folder: `backend/Auspex/GlobalFunctions/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Run a call function with a given prompt and time window for each company in a list, running several calls at the same time up to a fixed limit. Public entry point of the module.

## Inputs, outputs, and types

- **Input** includes a prompt identifier (`<sector>.<analysisType>`), `windowDays: number`, and a list of [`Company` records](../Shared/GlobalType.md#company). One run covers one prompt and one window. Parallel calls do not change this input.
- **Output:** a `RunResult<SentimentResult>` ([GlobalType](../Shared/GlobalType.md)): `{ results: SentimentResult[]; failures: RunFailure[] }`.

## Logic and behavior

Each call covers one prompt, one company, and one window. The run starts up to `maxParallelCalls` calls at once, and starts the next company each time a call finishes. Proposed starting value: 3, a constant in this component, to be adjusted after real runs. This component owns the limit because rate limits belong to the provider. The Emperor runs Auspex one run at a time, so the limit is never multiplied.

1. Before the first company, check once that the DeepSeek API key is configured. If it is missing, stop the whole run with one clear error instead of recording a failure per company.
2. Run the DeepSeek call function with the prompt identifier and the time window for each company in the list, with at most `maxParallelCalls` calls running at once. No external library is needed.
3. Add each complete valid result to `results`, including its rationale.
4. If the call function reports a failure, add the company to `failures` with the reason and continue with the remaining companies. Exception: if DeepSeek rejects the key (HTTP 401) or reports no credit (HTTP 402), start no further calls, wait for the calls already running to finish, then stop the whole run with one clear error, because every remaining company would fail the same way. In these stop cases the function throws instead of returning a run result.
5. Return the run result with `results` and `failures` in the order of the input company list, whatever order the calls finish in. The Emperor stores the results in Librarium.

## Dependencies

- Calls: Call functions (AUS-01).
- Uses: GlobalType (SHR-01).
- Called by: Scripts (EMP-02), which pass the companies and run each prompt with a 3-day and a 14-day window.

## Verification

Proposed, to be completed when the design is validated:

- With more companies than `maxParallelCalls`, no more than `maxParallelCalls` calls run at the same time, and every company ends up in either `results` or `failures`.
- `results` and `failures` follow the input order even when calls finish in another order.
- After a 401 or 402, no new call starts and the run throws once the running calls finish.
- These checks use a stand-in call function, not the real DeepSeek API.

## Open decisions

- How the provider is selected once a second provider exists. Until then, the DeepSeek call function is used.
- How the call function tells this function that a failure was HTTP 401 or 402. Today the failure carries only a text reason. Parallel calls make this more pressing, because the run must stop starting new calls as soon as one call hits a stop case.
- Whether results from calls still running at a stop case are discarded, as now, or returned. They are already paid for.
- The final value of `maxParallelCalls`, after real runs show how often DeepSeek returns HTTP 429.
