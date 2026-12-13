# EnvVariable (Auspex)

Status: Built · Design validated by the owner (recorded 2026-12-06) · Workbook ID: AUS-05 · Folder: `backend/Auspex/EnvVariable/`
Module: [Auspex](Auspex.md)

## Purpose and scope

Reads the DeepSeek API key and run settings from the process environment: `DEEPSEEK_MODEL` (default `deepseek-flash`), `DEEPSEEK_TIMEOUT_MS` (default 120000), and `DEEPSEEK_GROUP_SIZE` (default 3). A set but invalid number throws a configuration error. For local runs, load the ignored `backend/.env.local` with Node's `--env-file` option.

## Inputs, outputs, and types

[`getDeepSeekApiKey()`](../../../backend/Auspex/EnvVariable/deepSeekConfig.ts) takes no arguments and returns a nonblank `string` from `DEEPSEEK_API_KEY`.

## Logic and behavior

Trim the value. Throw a configuration error if the key is missing or blank. Call functions turn the error into a company-specific failure.

## Dependencies

- Used by: Call functions (AUS-01).

## Verification

Verify that a configured key is accepted and a missing or blank key stops the call before any network request.

## Open decisions

None for `getDeepSeekApiKey`.
