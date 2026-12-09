# Scripts (The Emperor)

Status: Tested · Scope: Nasdaq AI and Nasdaq IT sentiment · Workbook ID: EMP-02 · Folder: `backend/TheEmperor/Scripts/`
Module: [The Emperor](TheEmperor.md)

## Purpose and scope

Two manual scripts run Nasdaq AI and Nasdaq IT sentiment research and store the successful results in Librarium. Market data collection remains in design.

- `runNasdaqAiSentiment.ts` runs the Nasdaq AI batch.
- `runNasdaqItSentiment.ts` runs the Nasdaq IT batch.

## Inputs, outputs, and types

- No command-line arguments and no return value. The script uses the configured `DEEPSEEK_API_KEY` and Librarium's default local database.
- Auspex returns `Promise<SentimentResult[]>` using the existing Shared contract. The script passes those results directly to Librarium.
- The command prints the number of results passed to storage after the save succeeds and exits with code 0. If initialization, the runner itself, or storage throws, the command prints the error and exits with code 1.

## Logic and behavior

Initialize the database before requesting research. Each script calls its corresponding Auspex runner, `runNasdaqAiSentiment()` or `runNasdaqItSentiment()`. Auspex owns company selection and the 3- and 14-day windows. Pass the successful results to `saveSentimentResults()` and print the count after the save returns. If every research call fails, the script processes zero results and exits successfully. A write failure rolls back the batch.

## Dependencies

- Calls Auspex (AUS-06) for Nasdaq AI and Nasdaq IT research, and Librarium (LIB-02, LIB-03) for initialization and transactional writes.
- Planned market data collection calls Adeptus Financiorum (ADF-02) and uses the Shared company list (SHR-02).

## Verification

With mocked DeepSeek responses, verify that each command stores every successful company and window result for its sector, prints the result count, and exits successfully. Verify that a storage failure rolls back the batch and exits with code 1.

On 2026-12-08, offline checks of both script entry points used mocked DeepSeek responses and in-memory SQLite. Each script stored 18 results when all calls succeeded and 17 after either an early malformed response or a final HTTP 400. When all calls returned HTTP 401, each script reported zero results and exited with code 0. A SQLite trigger that rejected a later insert rolled back the full batch and caused each script to exit with code 1.

## Open decisions

- Whether any scripts will run on a schedule.
- The market data workflow contract.
