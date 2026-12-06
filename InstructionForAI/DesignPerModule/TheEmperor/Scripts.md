# Scripts (The Emperor)

Status: In design · Workbook ID: EMP-02 · Proposed folder: `backend/TheEmperor/Scripts/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Runnable workflows that assemble the modules, for example:

- Research a company list with Auspex and store the results in Librarium.
- Collect market data with Adeptus Financiorum and store it in Librarium.

## Inputs, outputs, and types

Open. The research script receives a `RunResult<SentimentResult>` from Auspex ([GlobalType](../Shared/GlobalType.md)). Auspex instead throws one error when the API key is missing, rejected (HTTP 401), or out of credit (HTTP 402), which stops the run.

## Logic and behavior

- **Research:** run each Auspex prompt twice on the company list, once with a 3-day window and once with a 14-day window, so the sentiment can be compared over time. Start one Auspex run at a time and wait for it to finish before starting the next, because Auspex already runs several calls in parallel within its own limit. Pass each complete result, including its rationale, to Librarium for storage.
- The rest is open.

## Dependencies

- Calls: Auspex Global functions (AUS-02), Adeptus Financiorum Global functions (ADF-02), and Librarium Communication (LIB-03).
- Reads: Value List (SHR-02).

## Verification

Open.

## Open decisions

- How scripts are started: manually from the command line, on a schedule, or both.
- The first scripts to build.
