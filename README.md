# Inquisitor

## Objective

Inquisitor helps you research companies by gathering AI-generated assessments of company sentiment and market data such as stock prices. It stores both so you can retrieve them for later review and analysis.

## Modules

Modules are independent of one another. Only The Emperor calls other modules. The one exception is Imperial Light, which calls only the MainApp API over HTTP. Every module may import Shared, the library of shared types and lists. Each module's detailed design, with one document per component, is in its own folder under [InstructionForAI/DesignPerModule](InstructionForAI/DesignPerModule/), and [InquisitorPlan.xlsx](InquisitorPlan.xlsx) tracks the plan. Code lives in two folders. [backend](backend/) holds The Emperor, Auspex, Librarium, Adeptus Financiorum, Shared, and the local `backend/.env.local` configuration. `frontend/` will hold Imperial Light, which imports only type names from `backend/Shared` and gets all its data through the MainApp API. Librarium's local SQLite data path is under [backend/Librarium](backend/Librarium/).

| Module | What it does | Internal dependencies | External dependencies | Where it’s used |
|---|---|---|---|---|
| **[The Emperor](InstructionForAI/DesignPerModule/TheEmperor/TheEmperor.md) (`emperor`)** | Houses the main app and its scripts. Starts workflows, passes their results to Librarium, and retrieves stored data when needed. | Auspex for sentiment research, Adeptus Financiorum for market data, Librarium for storage, and Shared for the types and the company list. | None identified. | The entry point for running Inquisitor. Serves the data to Imperial Light. |
| **[Shared](InstructionForAI/DesignPerModule/Shared/Shared.md)** | Holds the global types, sentiment ratings, company and sector lists, and default sentiment windows. | None. | None. | Imported by every module. |
| **[Auspex](InstructionForAI/DesignPerModule/Auspex/Auspex.md)** | Runs sentiment research for a sector and returns structured company results for each search window. | Global types, companies, sectors, and default windows from Shared. | DeepSeek API with its web search tool. Other providers may be added later. | Provides predefined analysis runners for The Emperor. |
| **[Librarium](InstructionForAI/DesignPerModule/Librarium/Librarium.md)** | Stores sentiment assessments and market data in SQLite and makes them available for retrieval. Its tables follow the global types. | Global types from Shared. | SQLite. | Called by The Emperor to save results from Auspex and Adeptus Financiorum or retrieve earlier results. |
| **[Imperial Light](InstructionForAI/DesignPerModule/ImperialLight/ImperialLight.md)** | Web front end that displays the collected data with filters, graphs, and tables. | Gets all its data, including every list, through the MainApp local API in The Emperor. Global types from Shared, as type-only imports. | A front-end framework and a charting library, still to be decided. | Used to review and analyze the stored data. |
| **[Adeptus Financiorum](InstructionForAI/DesignPerModule/AdeptusFinanciorum/AdeptusFinanciorum.md)** | Collects regular stock and market data. | Global types from Shared. Receives the companies as input. | A market data source. The source and collection schedule are still to be decided. | Called by The Emperor during market data collection. |

## Setup and checks

Use Node.js 22.18.0 or later. Node 22.18.0 enabled TypeScript type stripping by default in the Node 22 series, so Inquisitor runs `.ts` files directly without a build step. [Node 22.18.0 release notes](https://nodejs.org/en/blog/release/v22.18.0/)

On Windows, install Node 24 LTS with the Windows Installer (`.msi`), then open a fresh PowerShell window and confirm the upgrade with `node --version`. [Official Node.js downloads](https://nodejs.org/en/download/)

From the repository root:

- `npm install` installs the development tools (TypeScript and the Node type definitions).
- `npm run typecheck` checks all TypeScript files in strict mode, as configured in [tsconfig.json](tsconfig.json).
- `npm test` runs every `*.test.ts` file with Node's built-in test runner.

Relative imports include the `.ts` extension, which Node requires to run TypeScript directly.

## Run sentiment research

From the repository root, with `DEEPSEEK_API_KEY` set in `backend/.env.local`:

```powershell
node --env-file=backend/.env.local backend/TheEmperor/Scripts/runNasdaqAiSentiment.ts
node --env-file=backend/.env.local backend/TheEmperor/Scripts/runNasdaqItSentiment.ts
```

Run the command for the sector you want. The `--env-file` option loads the DeepSeek key. Each command logs individual research failures, saves the successful results to `backend/Librarium/Database/librarium.sqlite`, and prints how many results it processed. If every research call fails, the command can exit successfully with zero results. A database initialization or write error exits with code 1.

If PowerShell still shows Node 22.17.1 while you are waiting to upgrade, add `--experimental-strip-types` immediately after `node` in either command.

## Query stored sentiment

From the repository root, start the local API after running a sentiment script to create the database.

```powershell
node backend/TheEmperor/MainApp/Server.ts
```

In another PowerShell window, request results by sector and analysis run time.

```powershell
Invoke-RestMethod 'http://127.0.0.1:3000/api/sentiment-results?sector=nasdaq-ai&from=2026-12-01T00:00:00.000Z&to=2026-12-11T00:00:00.000Z'
```

Both UTC bounds are required and filter the analysis run time. The start is inclusive and the end is exclusive. Omit the sector parameter to query both sectors. A valid request with no matches returns an empty JSON array. See the [API contract and verification](InstructionForAI/DesignPerModule/TheEmperor/MainApp.md) for all filters and status codes.

## Tools

- Open the [project map with item details](Tools/ProjectMap/ProjectMapDetailsV2.html) in Edge or Chrome and choose `InquisitorPlan.xlsx`. The map shows modules, components, dependencies, and counts by item status. Click a component to see its grouped items. [Project map guide](Tools/ProjectMap/README.md)
