# Value List (Shared)

Status: Built · Design validated by the owner (recorded 2026-12-06) · Workbook ID: SHR-02 · Folder: `backend/Shared/ValueList/`
Module: [Shared](Shared.md)

## Purpose and scope

Owns the shared lists of companies to research and track and the sector identifiers used to classify them.

## Inputs, outputs, and types

The files take no runtime input and export constant data. Each company has a permanent `companyId`, a `name`, one `ticker` and `exchange`, and a `sector` from `SECTORS`. All five fields are required by `Company`.

| File | Export | Data shape |
| --- | --- | --- |
| [`backend/Shared/ValueList/Companies.ts`](../../../backend/Shared/ValueList/Companies.ts) | `COMPANIES` | `ReadonlyArray<Company>` ([type inventory](GlobalType.md#company)). |
| [`backend/Shared/ValueList/Sectors.ts`](../../../backend/Shared/ValueList/Sectors.ts) | `SECTORS` | Read-only array of lowercase, hyphenated sector identifiers (`as const`). GlobalType derives `Sector` from this single source of sector values. |

## Logic and behavior

The initial list tracks one Nasdaq listing per company. Store `XNAS` as the exchange code and the stock symbol as a string. Keep the company ID independent of the listing so research and market data can refer to the same company if its ticker changes.

| Sector | Selection rule | Initial companies |
| --- | --- | --- |
| `nasdaq-ai` | Nasdaq-listed companies whose main business is AI models or cloud infrastructure built for AI. | Anthropic, CoreWeave, and Nebius Group. |
| `nasdaq-it` | Major Nasdaq-listed technology companies across platforms, cloud, devices, and semiconductors. | Alphabet, Amazon, Apple, Microsoft, Meta Platforms, NVIDIA, Broadcom, Advanced Micro Devices, and Micron Technology. |

The [Auspex prompt index](../Auspex/Prompts.md#prompt-index) defines the initial `nasdaq-ai` sentiment prompt. `nasdaq-it` sentiment research depends on a corresponding prompt.

## Dependencies

- Uses: GlobalType (SHR-01).
- Used by: GlobalType (SHR-01), which derives the `Sector` type from the sector list.
- Read by: Scripts (MAIN-02), which pass the companies to Auspex and Adeptus Financiorum as input, and MainApp (MAIN-01) if Imperial Light needs the list. Other modules never read the lists directly or keep a copy of them.

## Verification

Type-check the company list against `ReadonlyArray<Company>` and confirm that `Sector` derives from `SECTORS`. Verify that the list contains the agreed companies, every company has a declared sector and a Nasdaq ticker, and both company IDs and exchange–ticker pairs are unique.
