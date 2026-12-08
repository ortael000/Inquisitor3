# Value List (Shared)

Status: Built · Design validated by the owner (recorded 2026-12-06) · Workbook ID: SHR-02 · Folder: `backend/Shared/ValueList/`
Module: [Shared](Shared.md)

## Purpose and scope

Owns the company and sector lists and the default search windows for sentiment research.

## Inputs, outputs, and types

The files take no runtime input and export constant data. Each company has a permanent `companyId`, a `name`, one `ticker` and `exchange`, and a `sector` from `SECTORS`. All five fields are required by `Company`.

| File | Export | Data shape |
| --- | --- | --- |
| [`backend/Shared/ValueList/Companies.ts`](../../../backend/Shared/ValueList/Companies.ts) | `COMPANIES` | `ReadonlyArray<Company>` ([type inventory](GlobalType.md#company)). |
| [`backend/Shared/ValueList/Sectors.ts`](../../../backend/Shared/ValueList/Sectors.ts) | `SECTORS` | Read-only array of lowercase, hyphenated sector identifiers (`as const`). GlobalType derives `Sector` from this single source of sector values. |
| [`backend/Shared/ValueList/SentimentWindows.ts`](../../../backend/Shared/ValueList/SentimentWindows.ts) | `SENTIMENT_WINDOWS_DAYS` | Read-only tuple `[3, 14]` in days. |

## Logic and behavior

The list tracks one Nasdaq listing per company. Store `XNAS` as the exchange code and the stock symbol as a string. Keep the company ID independent of the listing so research and market data can refer to the same company if its ticker changes.

| Sector | Selection rule | Tracked companies |
| --- | --- | --- |
| `nasdaq-ai` | Nasdaq-listed companies whose main business is AI models or cloud infrastructure built for AI. | Anthropic, Boost Run, Cerebras Systems, ChronoScale, CoreWeave, IREN, Nebius Group, Sharon AI, and WhiteFiber. |
| `nasdaq-it` | Major Nasdaq-listed technology companies across platforms, cloud, devices, and semiconductors. | Alphabet, Amazon, Apple, Microsoft, Meta Platforms, NVIDIA, Broadcom, Advanced Micro Devices, and Micron Technology. |

The [Auspex prompt index](../Auspex/Prompts.md#prompt-index) lists the sentiment prompts for `nasdaq-ai` and `nasdaq-it`.

## Dependencies

- Uses: GlobalType (SHR-01).
- Used by: GlobalType (SHR-01), which derives the `Sector` type from the sector list.
- Read by: Auspex Global functions (AUS-02) selects companies by sector and reads the default sentiment windows. Scripts (EMP-02) supply companies to Adeptus Financiorum, and MainApp (EMP-01) serves the lists to Imperial Light. Auspex Call functions (AUS-01) and Librarium Communication (LIB-03) use the sector identifiers for validation.

## Verification

Type-check the company list against `ReadonlyArray<Company>` and confirm that `Sector` derives from `SECTORS`. Verify that the list contains the agreed companies, every company has a declared sector and a Nasdaq ticker, and both company IDs and exchange–ticker pairs are unique.

The [Auspex batch verification](../Auspex/GlobalFunctions.md#verification) exercised both default windows using the Shared tuple.
