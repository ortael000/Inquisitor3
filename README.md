# Inquisitor

## Objective

Inquisitor helps you research companies by gathering AI-generated assessments of company sentiment and market data such as stock prices. It stores both so you can retrieve them for later review and analysis.

## Modules

Modules are independent of one another. Only Inquisitor Main calls other modules. The one exception is Imperial Light, which calls only the MainApp API over HTTP. Every module may import Shared, the library of shared types and lists. Each module's detailed design, with one document per component, is in its own folder under [backend/DesignPerModule](backend/DesignPerModule/), and [InquisitorPlan.xlsx](InquisitorPlan.xlsx) tracks the plan. Librarium's implementation and local SQLite data path are under [backend/Librarium](backend/Librarium/).

| Module | What it does | Internal dependencies | External dependencies | Where it’s used |
|---|---|---|---|---|
| **[Inquisitor Main](backend/DesignPerModule/InquisitorMain/InquisitorMain.md) (`main`)** | Houses the main app and its scripts. Starts workflows, passes their results to Librarium, and retrieves stored data when needed. | Auspex for sentiment research, Adeptus Financiorum for market data, Librarium for storage, and Shared for the types and the company list. | None identified. | The entry point for running Inquisitor. Serves the data to Imperial Light. |
| **[Shared](backend/DesignPerModule/Shared/Shared.md)** | Holds the global types and the Value List, which contains the company and sector lists. A library with no functions to call. | None. | None. | Imported by every module. |
| **[Auspex](backend/DesignPerModule/Auspex/Auspex.md)** | Researches companies by sending prompts to an AI API and returns structured, verified results. | Global types from Shared. Receives the companies as input. | DeepSeek API with its web search tool. Other providers may be added later. | Called by Inquisitor Main during company research. |
| **[Librarium](backend/DesignPerModule/Librarium/Librarium.md)** | Stores sentiment assessments and market data in SQLite and makes them available for retrieval. Its tables follow the global types. | Global types from Shared. | SQLite. | Called by Inquisitor Main to save results from Auspex and Adeptus Financiorum or retrieve earlier results. |
| **[Imperial Light](backend/DesignPerModule/ImperialLight/ImperialLight.md)** | Web front end that displays the collected data with filters, graphs, and tables. | Gets its data through Inquisitor Main. The access method is still open. Global types from Shared, as type-only imports. | A front-end framework and a charting library, still to be decided. | Used to review and analyze the stored data. |
| **[Adeptus Financiorum](backend/DesignPerModule/AdeptusFinanciorum/AdeptusFinanciorum.md)** | Collects regular stock and market data. | Global types from Shared. Receives the companies as input. | A market data source. The source and collection schedule are still to be decided. | Called by Inquisitor Main during market data collection. |

## Tools

- Open the [project map](Tools/ProjectMap/ProjectMap.html) or the [map with item details](Tools/ProjectMap/ProjectMapDetails.html) in Edge or Chrome and choose `InquisitorPlan.xlsx`. Both show modules, components, and dependencies. The detailed map shows grouped items when you click a component. [Project map guide](Tools/ProjectMap/README.md)
