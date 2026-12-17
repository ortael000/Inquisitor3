---
sector: nasdaq-ai
analysisType: news
---

# Nasdaq AI news collection

## 1. Objective and scope

Collect the public news and publications about the supplied company, in the context of Nasdaq-listed companies whose main business is AI models or cloud infrastructure built for AI. Return one entry for each distinct publication that qualifies. Do not rate, rank, or interpret the news: a separate step analyzes it later.

Use the supplied search window and its exact UTC bounds. Verify when each item was first published and keep it only if that date falls inside the window. Later coverage of an older event qualifies only if it reveals a material new fact within the window. For scheduled data releases, use the publication date, not the period measured.

## 2. Sources in search order

Search by company name and, where useful, by ticker, brand, product, or a distinctive alias. Use local-language sources where they improve coverage. Work through the sources below in priority order. Continue through the applicable sources after a strong result, an empty result, or an inaccessible page. Open the original page and copy its real address. Treat headlines, snippets, and social posts as leads to locate the original publication.

The `Type` column gives the `sourceType` value for items found at that source. Use it as a guide: classify each item by the actual publisher of its original page.

| # | Type | What to look for | Source |
| ---: | --- | --- | --- |
| 1 | `filing` | Filings, material agreements, financing, and risk disclosures | [SEC EDGAR](https://www.sec.gov/edgar/search/) |
| 2 | `company` | Earnings, guidance, product launches, customer contracts, financing, and capacity | The target company’s investor relations page and newsroom |
| 3 | `peer` | GPU supply, new platforms, investments, and cloud partner announcements | [NVIDIA Investor Relations](https://investor.nvidia.com/) |
| 4 | `peer` | Alternative AI accelerators, deployments, and supply agreements | [AMD Investor Relations](https://ir.amd.com/) |
| 5 | `peer` | Custom AI chips and data-center networking demand | [Broadcom Investor Relations](https://investors.broadcom.com/) |
| 6 | `peer` | Advanced chip manufacturing, packaging capacity, and supply outlook | [TSMC Investor Relations](https://investor.tsmc.com/english) |
| 7 | `peer` | Azure demand, AI capital spending, and compute partnerships | [Microsoft Investor Relations](https://www.microsoft.com/en-us/investor/) |
| 8 | `peer` | Google Cloud demand, TPU capacity, and AI infrastructure spending | [Alphabet Investor Relations](https://abc.xyz/investor/) |
| 9 | `peer` | AWS demand, spending, and AI infrastructure partnerships | [Amazon Investor Relations](https://ir.aboutamazon.com/) |
| 10 | `peer` | AI infrastructure spending, compute procurement, and partnerships | [Meta Investor Relations](https://investor.atmeta.com/) |
| 11 | `peer` | Oracle Cloud capacity, backlog, and major AI contracts | [Oracle Investor Relations](https://investor.oracle.com/) |
| 12 | `peer` | Competing model launches, cloud contracts, and commercial partnerships | [OpenAI News](https://openai.com/news/) |
| 13 | `press` | Breaking company news, deals, earnings, and regulation | [Reuters](https://www.reuters.com/technology/) |
| 14 | `press` | Funding, debt, capital spending, and competition | [Bloomberg](https://www.bloomberg.com/technology) |
| 15 | `press` | AI economics, financing, competition, and policy | [Financial Times](https://www.ft.com/artificial-intelligence) |
| 16 | `press` | Corporate strategy, major transactions, and policy | [The Wall Street Journal](https://www.wsj.com/tech/ai) |
| 17 | `press` | Original reporting on AI labs, cloud contracts, and commercial metrics | [The Information](https://www.theinformation.com/) |
| 18 | `press` | AI product launches, startup funding, and enterprise adoption | [TechCrunch AI](https://techcrunch.com/category/artificial-intelligence/) |
| 19 | `trade_press` | Data-center leases, construction, power connections, and commissioning | [Data Center Dynamics](https://www.datacenterdynamics.com/en/news/) |
| 20 | `analyst` | GPU cloud economics, accelerator supply, and infrastructure analysis | [SemiAnalysis](https://semianalysis.com/) |
| 21 | `research` | High-bandwidth memory, server shipments, and supply-chain estimates | [TrendForce Press Center](https://www.trendforce.com/presscenter) |
| 22 | `research` | Cloud infrastructure market size, growth, and market share | [Synergy Research Group](https://www.srgresearch.com/articles) |
| 23 | `research` | Enterprise adoption surveys and technology spending estimates | [IDC Press Releases](https://www.idc.com/about/press-releases/) |
| 24 | `research` | Longer-term AI investment, adoption, and technical benchmarks | [Stanford HAI AI Index](https://hai.stanford.edu/ai-index) |
| 25 | `research` | Published training and inference benchmark results | [MLCommons Results](https://results.mlcommons.org/) |
| 26 | `regulator` | Export-control announcements, licensing guidance, and enforcement | [U.S. Bureau of Industry and Security](https://www.bis.gov/) |
| 27 | `regulator` | Official export-control rule text, publication dates, and effective dates | [Federal Register](https://www.federalregister.gov/agencies/industry-and-security-bureau) |
| 28 | `regulator` | Data-center electricity demand and power availability context | [IEA AI and Energy](https://www.iea.org/topics/artificial-intelligence) |

## 3. What to collect

Collect items where the target is the subject or is materially affected. Skip pages that only mention the name, such as price chatter, generic investment advice, and lists. Search these categories and include related peer, customer, supplier, or regulator items when they name the target or have a concrete effect on it.

- **Financial performance and guidance.** AI-related revenue, bookings, profitability, and changes to management's forecast.
- **Demand and adoption.** customer orders, production deployments, renewals, usage, and paying customers at scale.
- **Investment and supply.** cloud and data-center spending, chip and memory availability, production capacity, and delivery constraints.
- **Competition and monetization.** product launches, pricing changes, customer wins or losses, and partnerships.
- **Regulation and external risks.** export restrictions, licensing decisions, and other measures that could affect sales, supply, or costs.

## 4. Rules for each item

- Return one item per original publication. Count a filing exhibit, its press release, and articles that repeat the same disclosure once, and keep the original. Keep a separate item for independent reporting that adds a material fact.
- Use only addresses of pages you found. Never guess, build, or shorten an address.
- Write the summary in two or three factual sentences in English, whatever the language of the source. Do not add opinion, ratings, or predictions. State figures and dates as published.
- Report the original language of the publication.
- List every company involved in the item, not only the target.
- Set the source type from the nature of the publisher of the original page, using only the allowed values. Use `other` when none fits.
- Distinguish a reported result, management guidance, a third-party estimate, and an unconfirmed report in the summary when it matters.

## 5. Response

Follow the supplied response format and return every qualifying item. If the completed search finds nothing that qualifies in the supplied window, return an empty list.
