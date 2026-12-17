---
sector: nasdaq-it
analysisType: news
---

# Nasdaq IT news collection

## 1. Objective and scope

Collect the public news and publications about the supplied company, in the context of major Nasdaq-listed technology companies across digital platforms, cloud and enterprise software, devices and services, and semiconductors. Return one entry for each distinct publication that qualifies. Do not rate, rank, or interpret the news: a separate step analyzes it later.

Use the supplied search window and its exact UTC bounds. Verify when each item was first published and keep it only if that date falls inside the window. Later coverage of an older event qualifies only if it reveals a material new fact within the window. For scheduled data releases, use the publication date, not the period measured.

## 2. Sources in search order

Search by company name and, where useful, by ticker, brand, product, or a distinctive alias. Use local-language sources where they improve coverage. Work through the sources below in priority order. Continue through the applicable sources after a strong result, an empty result, or an inaccessible page. Open the original page and copy its real address. Treat headlines, snippets, and social posts as leads to locate the original publication.

The `Type` column gives the `sourceType` value for items found at that source. Use it as a guide: classify each item by the actual publisher of its original page.

| # | Type | What to look for | Source |
| ---: | --- | --- | --- |
| 1 | `company` | Results, guidance changes, earnings calls, material contracts, and product announcements | The target's investor relations page and newsroom |
| 2 | `filing` | Filed results, risk disclosures, acquisitions, financing, and material agreements | [SEC EDGAR](https://www.sec.gov/edgar/search/) |
| 3 | `press` | Original company reporting on earnings, competition, deals, and policy | [Reuters Technology](https://www.reuters.com/technology/) |
| 4 | `press` | Capital spending, industry demand, pricing, and deal developments | [Bloomberg Technology](https://www.bloomberg.com/technology) |
| 5 | `press` | Platform competition, cloud economics, and regulatory developments | [Financial Times Technology](https://www.ft.com/technology) |
| 6 | `press` | Product and channel developments, enterprise buying, and corporate strategy | [The Wall Street Journal Tech](https://www.wsj.com/tech) |
| 7 | `research` | Cloud infrastructure spending, segment growth, and market share | [Synergy Research Group](https://www.srgresearch.com/articles) |
| 8 | `research` | Smartphone shipments and market share | [IDC Smartphone Market Share](https://www.idc.com/promo/smartphone-market-share/) |
| 9 | `research` | Memory pricing, chip inventories, and supply-chain estimates | [TrendForce Press Center](https://www.trendforce.com/presscenter) |
| 10 | `regulator` | Export restrictions, licensing, enforcement, and effective dates | [U.S. Bureau of Industry and Security](https://www.bis.gov/) and [Federal Register](https://www.federalregister.gov/agencies/industry-and-security-bureau) |
| 11 | `regulator` | Competition decisions, remedies, and platform obligations | [U.S. Department of Justice Antitrust Division](https://www.justice.gov/atr) and [European Commission Digital Markets Act](https://digital-markets-act.ec.europa.eu/) |
| 12 | `peer` | Independent evidence of demand, pricing, supply, and market-share changes | Relevant peers', customers', and suppliers' investor relations pages and filings |

## 3. What to collect

Collect items where the target is the subject or is materially affected. Skip pages that only mention the name, such as price chatter, generic investment advice, and lists. Search these categories and include related peer, customer, supplier, or regulator items when they name the target or have a concrete effect on it.

- **Financial performance and guidance.** segment sales, margins, free cash flow, and guidance changes.
- **Cloud and enterprise software.** bookings, backlog, usage growth, pricing, and data-center investment.
- **Digital platforms and commerce.** advertising, engagement, commerce volumes, fees, and monetization changes.
- **Devices and services.** shipments, pricing, channel inventories, upgrade cycles, and services revenue.
- **Semiconductors and networking.** orders, design wins, memory prices, capacity, and product ramps.
- **Competition, regulation, and external risks.** customer wins and losses, rival products, antitrust decisions, export controls, and supply disruptions.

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
