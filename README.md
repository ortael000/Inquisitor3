# Inquisitor

## Objective

Inquisitor helps you research companies by gathering AI-generated assessments of company sentiment and market data such as stock prices. It stores both so you can retrieve them for later review and analysis.

## Modules

| Module | What it does | Internal dependencies | External dependencies | Where it’s used |
|---|---|---|---|---|
| **Inquisitor Main (`main`)** | Houses the main app and its scripts. Starts workflows, passes their results to Archivum Magnum, and retrieves stored data when needed. | Auspex Inquisitorius for sentiment research, Adeptus Financierum for market data, and Archivum Magnum for storage. | None identified. | The entry point for running Inquisitor. |
| **Auspex Inquisitorius** | Researches company sentiment and returns a structured assessment. | Requires company information. Its source within the project is still open. | An AI provider. The provider is still to be decided. | Called by Inquisitor Main during company research. |
| **Archivum Magnum** | Stores sentiment assessments and market data and makes them available for retrieval. | None identified. | A data store. The storage design is still open. | Called by Inquisitor Main to save results from Auspex Inquisitorius and Adeptus Financierum or retrieve earlier results. |
| **Adeptus Financierum** | Collects market data such as stock prices. | None identified. | A market data source. The source and collection schedule are still to be decided. | Called by Inquisitor Main during market data collection. |
