---
sector: automotive-us-europe
analysisType: news
---

# U.S. and European automotive news collection

## 1. Objective and scope

Collect the public news and publications about the supplied company, in the context of listed automakers and major automotive suppliers in the United States and Europe, including their electric-vehicle, battery, and component businesses. Return one entry for each distinct publication that qualifies. Do not rate, rank, or interpret the news: a separate step analyzes it later.

Use the supplied search window and its exact UTC bounds. Verify when each item was first published and keep it only if that date falls inside the window. Later coverage of an older event qualifies only if it reveals a material new fact within the window. For scheduled data releases, use the publication date, not the period measured.

## 2. Sources in search order

Search by company name and, where useful, by ticker, brand, product, or a distinctive alias. Use local-language sources where they improve coverage. Work through the sources below in priority order. Continue through the applicable sources after a strong result, an empty result, or an inaccessible page. Open the original page and copy its real address. Treat headlines, snippets, and social posts as leads to locate the original publication.

The `Type` column gives the `sourceType` value for items found at that source. Use it as a guide: classify each item by the actual publisher of its original page.

| # | Type | What to look for | Source |
| ---: | --- | --- | --- |
| 1 | `company` | Earnings, guidance, deliveries, financing, recalls, and production plans | The target’s investor relations page and newsroom |
| 2 | `filing` | Filed results, risk disclosures, material agreements, and financing for SEC filers | [SEC EDGAR](https://www.sec.gov/edgar/search/) |
| 3 | `filing` | Regulated announcements and filed results for European issuers | The relevant exchange or national disclosure portal, such as [Euronext Company News](https://live.euronext.com/en/products/equities/company-news-archive), [Germany’s Company Register](https://www.unternehmensregister.de/en), or [London Stock Exchange News Explorer](https://www.londonstockexchange.com/en/news) |
| 4 | `press` | Independent reporting on company results, labor disputes, plant decisions, deals, and policy | [AP Business](https://apnews.com/business), [Financial Times Automobiles](https://www.ft.com/automobiles) |
| 5 | `research` | U.S. vehicle demand, transaction prices, incentives, and dealer inventory | [BEA light vehicle sales via FRED](https://fred.stlouisfed.org/series/ALTSALES), [Cox Automotive Market Snapshot](https://www.coxautoinc.com/market-snapshot/) |
| 6 | `research` | European registrations by market, manufacturer, and powertrain where available | [ACEA registration figures](https://www.acea.auto/reliable-data-statistics/), [SMMT UK car registrations](https://www.smmt.co.uk/vehicle-data/car-registrations/) |
| 7 | `trade_press` | EV launches, battery sourcing, factory ramps, and charging developments | [electrive](https://www.electrive.com/) |
| 8 | `regulator` | Official recall notices, investigations, and affected models | [NHTSA](https://www.nhtsa.gov/recalls), [EU Safety Gate](https://ec.europa.eu/safety-gate-alerts/screen/webReport), [UK vehicle recall notices](https://www.gov.uk/check-vehicle-recall) |
| 9 | `regulator` | Tariffs, emissions standards, incentives, and implementation dates | [U.S. Federal Register](https://www.federalregister.gov/), [EUR-Lex](https://eur-lex.europa.eu/), and the relevant national authority |
| 10 | `peer` | Independent confirmation of demand, production, sourcing, or contract changes | Relevant peers’, customers’, and suppliers’ investor relations pages and filings |

## 3. What to collect

Collect items where the target is the subject or is materially affected. Skip pages that only mention the name, such as price chatter, generic investment advice, and lists. Search these categories and include related peer, customer, supplier, or regulator items when they name the target or have a concrete effect on it.

- **Financial performance and guidance.** segment results, margins, cash flow, liquidity, and guidance changes.
- **Demand, pricing, and competition.** sales, deliveries, registrations, orders, inventories, incentives, and market share.
- **Production, investment, and supply.** factory utilization, model launches, stoppages, labor actions, and shortages of batteries, semiconductors, or other inputs; supplier contract wins and losses.
- **Regulation, trade, and safety.** tariffs, emissions rules, incentives, recalls, and investigations.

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
