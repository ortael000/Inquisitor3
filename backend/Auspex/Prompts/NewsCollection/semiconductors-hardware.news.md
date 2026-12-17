---
sector: semiconductors-hardware
analysisType: news
---

# Semiconductors & Hardware Technology news collection

## 1. Objective and scope

Collect the public news and publications about the supplied company, in the context of U.S. and European chip designers, IP licensors, memory makers, foundries, chipmaking equipment suppliers, and server and networking hardware companies. Return one entry for each distinct publication that qualifies. Do not rate, rank, or interpret the news: a separate step analyzes it later.

Use the supplied search window and its exact UTC bounds. Verify when each item was first published and keep it only if that date falls inside the window. Later coverage of an older event qualifies only if it reveals a material new fact within the window. For scheduled data releases, use the publication date, not the period measured.

## 2. Sources in search order

Search by company name and, where useful, by ticker, brand, product, or a distinctive alias. Use local-language sources where they improve coverage. Work through the sources below in priority order. Continue through the applicable sources after a strong result, an empty result, or an inaccessible page. Open the original page and copy its real address. Treat headlines, snippets, and social posts as leads to locate the original publication.

The `Type` column gives the `sourceType` value for items found at that source. Use it as a guide: classify each item by the actual publisher of its original page.

| Priority | Type | Source | Evidence to look for |
| ---: | --- | --- | --- |
| 1 | `company`, `filing` | Target investor relations and newsroom, [SEC EDGAR](https://www.sec.gov/edgar/search/) for SEC filers | Earnings, guidance, segment disclosures, material agreements, shipment updates, and project milestones. Check filings and exhibits for scope, timing, and conditions. |
| 2 | `filing` | [Euronext Company News](https://live.euronext.com/en/products/equities/company-news-archive), [Dutch AFM financial reporting register](https://www.afm.nl/nl-nl/sector/registers/meldingenregisters/financiele-verslaggeving), [German Company Register](https://www.unternehmensregister.de/en), and the applicable national portal | Regulated European announcements and filed results. Use the issuer's public filings archive when a portal is unavailable. Use EDGAR for applicable U.S.-listed European issuers. |
| 3 | `press` | [Reuters Technology](https://www.reuters.com/technology/), [Financial Times Technology](https://www.ft.com/technology), and [AP Business](https://apnews.com/business) | Independent reporting on demand, supply, contracts, competition, and policy. Seek original reporting that tests the company's account. Use public issuer or regulatory documents for accessible confirmation. |
| 4 | `research` | [SIA market data](https://www.semiconductors.org/data-resources/market-data/), [WSTS releases](https://www.wsts.org/76/Recent-News-Release), [SEMI equipment billings](https://www.semi.org/en/products-services/market-data/equipment/billings-report), and [TrendForce Press Center](https://www.trendforce.com/presscenter) | Chip sales by product and region, equipment billings, memory pricing, inventories, foundry trends, packaging, and server shipment estimates. Prefer public releases where detailed datasets require access. |
| 5 | `regulator` | [U.S. BIS](https://www.bis.gov/), [Federal Register](https://www.federalregister.gov/), [USTR](https://ustr.gov/), [NIST CHIPS](https://www.nist.gov/chips), [EUR-Lex](https://eur-lex.europa.eu/), [European Chips Act](https://digital-strategy.ec.europa.eu/en/policies/european-chips-act), and relevant national authorities such as [Government of the Netherlands](https://www.government.nl/) | Original export rules and licensing notices, tariff schedules, subsidy decisions, and effective dates. Verify any material policy claim against the authority responsible for it. |
| 6 | `peer` | Relevant peer, customer, and supplier disclosures and filings | Corroborate order timing, deployments, available capacity, and supply constraints where they have a concrete effect on the target. |

## 3. What to collect

Collect items where the target is the subject or is materially affected. Skip pages that only mention the name, such as price chatter, generic investment advice, and lists. Search these categories and include related peer, customer, supplier, or regulator items when they name the target or have a concrete effect on it.

- **Processor demand and design wins.** CPU, GPU, accelerator, custom silicon, analog and power chips, and IP licensing.
- **Memory pricing and inventories.** DRAM, NAND, and high-bandwidth memory pricing, contract resets, and supply.
- **Foundry utilization and advanced packaging.** wafer starts, yields, capacity ramps, and packaging bottlenecks.
- **Chipmaking equipment orders.** fab and packaging capex, bookings, backlog, cancellations, and shipments.
- **Server and networking demand.** cloud and enterprise spending, server shipments, switch and interconnect deployments.
- **Export controls, tariffs, and subsidies.** rule text, legal stage, effective dates, licensing, and award conditions.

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
