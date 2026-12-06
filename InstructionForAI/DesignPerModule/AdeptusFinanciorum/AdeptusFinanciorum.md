# Adeptus Financiorum

Status: In design · Language: TypeScript · Proposed root folder: `backend/AdeptusFinanciorum/`

## Purpose

Collects regular stock and market data from a market data API so that Inquisitor Main can store it in Librarium. Built on the same pattern as Auspex.

## Components

The component list mirrors Auspex and is a proposal (open decision 4).

**Before you design or build a component, open its design document from the table below and work from it.** Record every approved decision about that component in its document. Keep this module document for decisions that span several components, such as the module's purpose, its public contract, and its dependencies.

| Component | Design | Proposed folder | Responsibility | Workbook ID |
|---|---|---|---|---|
| Call functions | [CallFunctions.md](CallFunctions.md) | `CallFunctions/` | Fetch market data for one company from the market data API and verify it. | ADF-01 |
| Global functions | [GlobalFunctions.md](GlobalFunctions.md) | `GlobalFunctions/` | Run the collection for a list of companies. Public entry point of the module. | ADF-02 |
| TypeFinanciorum | [TypeFinanciorum.md](TypeFinanciorum.md) | `types/` | Types used only inside this module. | ADF-03 |
| EnvVariable | [EnvVariable.md](EnvVariable.md) | `EnvVariable/` | Market data API key and configuration, stored in an uncommitted `.env` file. | ADF-04 |

## Dependencies

- Uses: GlobalType from Shared (types only). Adeptus Financiorum receives the companies as input and never reads the company list itself.
- External: a market data API (open).

## Open decisions

1. Market data source.
2. Data to collect: prices and volumes, and their frequency (hourly, daily).
3. Collection schedule and who starts it.
4. Whether to keep this component list or redesign it later.
