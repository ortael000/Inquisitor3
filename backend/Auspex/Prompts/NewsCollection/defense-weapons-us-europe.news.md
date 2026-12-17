---
sector: defense-weapons-us-europe
analysisType: news
---

# Military Weapons & Defense Manufacturing news collection

## 1. Objective and scope

Collect the public news and publications about the supplied company, in the context of U.S. and European manufacturers of military aircraft, missiles, ammunition, armored vehicles, naval vessels, drones, and defense components, with developments in other markets included when they directly affect the target. Return one entry for each distinct publication that qualifies. Do not rate, rank, or interpret the news: a separate step analyzes it later.

Use the supplied search window and its exact UTC bounds. Verify when each item was first published and keep it only if that date falls inside the window. Later coverage of an older event qualifies only if it reveals a material new fact within the window. For scheduled data releases, use the publication date, not the period measured.

## 2. Sources in search order

Search by company name and, where useful, by ticker, brand, product, or a distinctive alias. Use local-language sources where they improve coverage. Work through the sources below in priority order. Continue through the applicable sources after a strong result, an empty result, or an inaccessible page. Open the original page and copy its real address. Treat headlines, snippets, and social posts as leads to locate the original publication.

The `Type` column gives the `sourceType` value for items found at that source. Use it as a guide: classify each item by the actual publisher of its original page.

| Priority | Type | Source | Evidence to look for |
| ---: | --- | --- | --- |
| 1 | `company`, `filing` | Target investor relations and newsroom, [SEC EDGAR](https://www.sec.gov/edgar/search/), [Euronext Company News](https://live.euronext.com/en/products/equities/company-news-archive), and the applicable exchange or national disclosure portal | Earnings, defense segment results, guidance, backlog definitions, contract exposure, and management's estimate of financial impact. Use the issuer's public filings archive when a portal is unavailable. |
| 2 | `regulator` | [U.S. defense contract announcements](https://www.war.gov/News/Contracts/), [USAspending.gov](https://www.usaspending.gov/), [EU Tenders Electronic Daily](https://ted.europa.eu/en/), [UK Find a Tender](https://www.find-tender.service.gov.uk/Search), and the procuring authority's public releases | Signed awards, modifications, funded amounts, delivery obligations, and the contractor's role. Cross-check award ceilings and reported obligations when both are available. |
| 3 | `regulator` | [Congress.gov](https://www.congress.gov/), national budget and defense ministry publications, [NATO expenditure publications](https://www.nato.int/en/what-we-do/introduction-to-nato/defence-expenditures-and-natos-5-commitment), [U.S. State Department arms sales notifications](https://www.state.gov/arms-sales-congressional-notifications/), and relevant national export authorities | Budget proposals, appropriations, procurement decisions, and export notifications or approvals. Use the [DSCA archive](https://www.dsca.mil/press-media/major-arms-sales) for earlier U.S. notifications. Confirm the decision's legal stage and whether it affects a program the target supplies. |
| 4 | `press`, `trade_press` | [Reuters Business](https://www.reuters.com/business/), [Financial Times Aerospace & Defence](https://www.ft.com/aerospace-defence), [AP Business](https://apnews.com/business), and [Defense News](https://www.defensenews.com/) | Original reporting on procurement, cancellations, supplier problems, and cost pressures. When reporting is inaccessible, seek a public filing, award document, or independent public account. |
| 5 | `peer` | Relevant customers', suppliers', and peers' public releases and filings | Corroborate order timing, deliveries, costs, and exposure to joint ventures or subcontracted work. Use peer or industry developments only when the evidence connects them to the target. |

## 3. What to collect

Collect items where the target is the subject or is materially affected. Skip pages that only mention the name, such as price chatter, generic investment advice, and lists. Search these categories and include related peer, customer, supplier, or regulator items when they name the target or have a concrete effect on it.

- **Budgets and funding.** budget requests, authorizations, appropriations, and program allocations.
- **Contract awards and backlog.** signed awards, options, framework ceilings, funded orders, and cancellations, with the target's role as prime contractor, partner, or supplier.
- **Deliveries and production.** reported deliveries, customer acceptance, program charges, and labor or component constraints.
- **Contract economics and segment mix.** defense segment sales, margins, fixed-price charges, and guidance changes.
- **Exports and competition.** export notifications and approvals, customer selections, order signatures, cancellations, and lost bids.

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
