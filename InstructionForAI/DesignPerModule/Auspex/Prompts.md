# Prompts (Auspex)

Status: In design · Workbook ID: AUS-03 · Proposed folder: `Auspex/Prompts/`
Module: [Auspex](Auspex.md)

## Purpose and scope

The prompt texts used by the call functions. Each prompt targets one industry sector and one analysis type, and each analysis type has its own expected output. The owner writes and refines the prompt texts.

## Inputs, outputs, and types

- **Storage:** one Markdown file per prompt in `Auspex/Prompts/`, named `<sector>.<analysisType>.md`, for example `banking.sentiment.md`. A short header gives the sector and analysis type, followed by the prompt text in plain prose.
- **Sector:** the owner defines sectors at a granular level and may include where the companies are quoted, for example a sector for large IT companies listed on Nasdaq. There is no separate geographic scope. Auspex uses only the `Sector` type from [GlobalType](../Shared/GlobalType.md). The sector values live in the sector list in [Companies](../Shared/Companies.md) (SHR-02).
- **Identifier:** `<sector>.<analysisType>`, the filename without its extension. The global function and call functions receive this identifier.
- **Header:** front matter with `sector` and `analysisType`, followed by the prompt text, for example:

  ```markdown
  ---
  sector: it-ai
  analysisType: sentiment
  ---
  You are a financial news analyst. ...
  ```

- **Answer format:** not part of the prompt file. The call function adds the answer-format instructions from the expected output type of the analysis.
- **Time window:** not part of the prompt file. The call function appends the time window to the prompt text, so one prompt serves both the 3-day and the 14-day runs.

## Prompt index

| Prompt identifier | Sector | Analysis type | Expected output | Status |
|---|---|---|---|---|
| None yet | | | | |

## Logic and behavior

Not applicable: this component holds prompt texts.

## Dependencies

- Used by: Call functions (AUS-01).

## Verification

Open.

## Open decisions

- The first sector identifier and the first prompt. The first analysis type is `sentiment`.
