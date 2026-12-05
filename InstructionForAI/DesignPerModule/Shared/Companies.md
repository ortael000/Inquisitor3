# Companies (Shared)

Status: In design · Workbook ID: SHR-02 · Proposed folder: `Shared/Companies/`
Module: [Shared](Shared.md)

## Purpose and scope

The list of companies to research and track, and next to it the list of sectors.

## Inputs, outputs, and types

- **Company list:** open. Each entry uses the company type from GlobalType (SHR-01).
- **Sector list:** `Shared/Companies/Sectors.ts` exports `SECTORS`, a read-only array of sector identifiers (`as const`). It is the single source of the sector values. The `Sector` type in GlobalType (`SectorTypes.ts`) is derived from it. The first identifier is open.

## Logic and behavior

Not applicable: this component holds data.

## Dependencies

- Uses: GlobalType (SHR-01).
- Used by: GlobalType (SHR-01), which derives the `Sector` type from the sector list.
- Read by: Scripts (MAIN-02), which pass the companies to Auspex and Adeptus Financiorum as input, and MainApp (MAIN-01) if Imperial Light needs the list. Other modules never read the lists directly or keep a copy of them.

## Verification

Open.

## Open decisions

- Format of the company list: TypeScript constant, JSON file, or Librarium table.
- The fields that identify a company: name, ticker, sector, or others.
- The first sector identifiers.
