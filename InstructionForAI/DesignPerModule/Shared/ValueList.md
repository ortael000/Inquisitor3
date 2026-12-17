# Value List (Shared)

Status: Built · Scope: Hardware and defense listings tested 2026-12-12; exchange time zones Tested 2026-12-13; call and source type lists Built 2026-12-16 · Workbook ID: SHR-02 · Folder: `backend/Shared/ValueList/`
Module: [Shared](Shared.md)

## Purpose and scope

Owns the company and sector lists, the default search windows for sentiment research, and the call type and source type lists.

## Inputs, outputs, and types

The files take no runtime input and export constant data. Each company has a permanent `companyId`, a `name`, one `ticker` and `exchange`, and a `sector` from `SECTORS`. Each also has a [`yahooSymbol`](#yahoo-symbols). All six fields are required by `Company`.

| File | Export | Data shape |
| --- | --- | --- |
| [`backend/Shared/ValueList/Companies.ts`](../../../backend/Shared/ValueList/Companies.ts) | `COMPANIES` | `ReadonlyArray<Company>` ([type inventory](GlobalType.md#company)). |
| Same file | `isCompanyInSector` | Takes a required `Company` and `Sector` and returns a `boolean` for sentiment eligibility. |
| [`backend/Shared/ValueList/Sectors.ts`](../../../backend/Shared/ValueList/Sectors.ts) | `SECTORS` | Read-only array of lowercase, hyphenated sector identifiers (`as const`). GlobalType derives `Sector` from this single source of sector values. |
| [`backend/Shared/ValueList/CallTypes.ts`](../../../backend/Shared/ValueList/CallTypes.ts) | `CALL_TYPES`, `CallType` | Read-only list `["sentiment", "news"]` and the type derived from it. Add a value for each new kind of call. |
| [`backend/Shared/ValueList/SourceTypes.ts`](../../../backend/Shared/ValueList/SourceTypes.ts) | `SOURCE_TYPES`, `SourceType` | Read-only list of the 15 source kinds defined [below](#call-types-and-source-types). |
| [`backend/Shared/ValueList/SentimentWindows.ts`](../../../backend/Shared/ValueList/SentimentWindows.ts) | `SENTIMENT_WINDOWS_DAYS` | Read-only tuple `[1, 3, 14]` in days. |
| [`backend/Shared/ValueList/ExchangeTimeZones.ts`](../../../backend/Shared/ValueList/ExchangeTimeZones.ts) | `EXCHANGE_TIME_ZONES` | `Readonly<Record<string, string>>` from each exchange code used in `COMPANIES` to its IANA time zone (see below). |

## Logic and behavior

`EXCHANGE_TIME_ZONES` maps every `exchange` value of `COMPANIES` to the IANA time zone of that exchange. [`tradingDate`](Helpers.md) uses it to turn an hourly candle start into the trading date of its daily candle. Adding a company on a new exchange requires adding that exchange here.

| Exchange | Time zone |
|---|---|
| `XNAS`, `XNYS` | `America/New_York` |
| `XLON` | `Europe/London` |
| `XETR` | `Europe/Berlin` |
| `XAMS` | `Europe/Amsterdam` |
| `XPAR` | `Europe/Paris` |
| `XMIL` | `Europe/Rome` |
| `XOSL` | `Europe/Oslo` |
| `XSTO` | `Europe/Stockholm` |

The list tracks one listing per company. Store the operating market identifier code as `exchange` and the stock symbol as a string. Keep the company ID independent of the listing so research and market data can refer to the same company if its ticker changes.

| Sector | Selection rule | Tracked companies |
| --- | --- | --- |
| `nasdaq-ai` | Nasdaq-listed companies whose main business is AI models or cloud infrastructure built for AI. | Anthropic, Boost Run, Cerebras Systems, ChronoScale, CoreWeave, IREN, Nebius Group, Sharon AI, and WhiteFiber. |
| `nasdaq-it` | Major Nasdaq-listed technology companies across platforms, cloud, devices, and semiconductors. | Alphabet, Amazon, Apple, Microsoft, Meta Platforms, NVIDIA, Broadcom, Advanced Micro Devices, and Micron Technology. |
| `automotive-us-europe` | Listed automakers and major automotive suppliers in the U.S. and Europe. | Ford, General Motors, Tesla, BorgWarner, Volkswagen, BMW, Mercedes-Benz Group, Stellantis, Renault, and Valeo. |
| `semiconductors-hardware` | U.S. and European chip designers, IP licensors, memory makers, foundries, chipmaking equipment suppliers, and server and networking hardware companies. | The 20 listings below. |
| `defense-weapons-us-europe` | Listed U.S. and European manufacturers of military systems and equipment and their component suppliers. | The 20 listings in [Military Weapons & Defense Manufacturing](#military-weapons--defense-manufacturing-listings). |

For automotive companies with multiple listings or share classes, use the listing recorded in `COMPANIES`. Volkswagen uses its Xetra preferred shares and Stellantis uses its Milan listing. General Motors uses Nasdaq. [Volkswagen share data](https://annualreport2025.volkswagen-group.com/group-management-report/shares-and-bonds/share-key-figures.html), [Stellantis stock information](https://www.stellantis.com/en/investors/stock-and-shareholder-info/stock-info), [General Motors listing on Nasdaq](https://www.nasdaq.com/events/general-motors-rings-opening-bell)

See the Auspex worksheet in [InquisitorPlan.xlsx](../../../InquisitorPlan.xlsx) for the corresponding sentiment prompts.

### Semiconductors & Hardware Technology listings

The membership check uses the canonical `Company.sector` and four additional hardware memberships keyed by company ID. NVIDIA (`nvidia`), AMD (`amd`), Broadcom (`broadcom`), and Micron Technology (`micron-technology`) keep their Nasdaq IT company records and qualify for both runs. Listing verification covers the exchange and ticker. Trading access depends on the broker and account.

| Company group | Tracked exchange | Tickers | Listing sources |
| --- | --- | --- | --- |
| U.S. | Nasdaq (`XNAS`) | NVDA, AMD, INTC, QCOM, AVGO, MU, TXN, GFS, AMAT, LRCX, KLAC | [Nasdaq-listed symbol directory](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt) |
| U.S. | NYSE (`XNYS`) | DELL (Class C), ANET | [Dell](https://investors.delltechnologies.com/company-information/faq), [Arista](https://investors.arista.com/Stock-Information/default.aspx) |
| Europe | Euronext Amsterdam (`XAMS`) | ASML, ASM, BESI | [ASML](https://investor.asml.com/share-information), [ASM International](https://www.asm.com/investors/share-performance), [BE Semiconductor Industries](https://www.besi.com/investor-relations/share-information) |
| Europe | Euronext Paris (`XPAR`) | STMPA | [STMicroelectronics](https://newsroom.st.com/media-center/press-item.html/c3163.html), [Euronext Paris](https://live.euronext.com/en/product/equities/NL0000226223-XPAR) |
| Europe | Xetra (`XETR`) | IFX | [Deutsche Börse](https://live.deutsche-boerse.com/equity/infineon-technologies-ag?lang=en) |
| Europe | Nasdaq (`XNAS`) | ARM (UK, ADS), NXPI (Netherlands) | [Arm Form 20-F](https://www.sec.gov/Archives/edgar/data/1973239/000197323926000097/arm-20260331.htm), [NXP stock information](https://investors.nxp.com/stocks-and-bonds/stock-quote) |

### Military Weapons & Defense Manufacturing listings

The sector has 13 U.S. and seven European issuers. Each company has one canonical listing. The Yahoo symbols feed the shared market-data workflow. Broker access depends on the broker and account.

| Company group | Tracked exchange | Tickers | Listing sources |
| --- | --- | --- | --- |
| U.S. | NYSE (`XNYS`) | LMT, RTX, NOC, GD, BA, LHX, HII, TXT, CW, KRMN | [Exchange directory](https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt), [exchange codes](https://www.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs) |
| U.S. | Nasdaq (`XNAS`) | AVAV, KTOS, MRCY | [Exchange directory](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt) |
| Europe | London Stock Exchange (`XLON`) | BA. | [BAE Systems](https://www.londonstockexchange.com/en/quote/equity/BA~/company-page) |
| Europe | Xetra (`XETR`) | RHM | [Rheinmetall](https://www.rheinmetall.com/en/investor-relations/share/basic-information) |
| Europe | Euronext Milan (`XMIL`) | LDO | [Leonardo](https://www.borsaitaliana.it/borsa/azioni/dati-completi.html?isin=IT0003856405&lang=it) |
| Europe | Nasdaq Stockholm (`XSTO`) | SAAB B | [Saab](https://www.saab.com/investors/the-share) |
| Europe | Euronext Paris (`XPAR`) | HO, AM | [Thales](https://live.euronext.com/fr/product/equities/FR0000121329-XPAR/market-information), [Dassault Aviation](https://live.euronext.com/en/products/equities/company-news/2026-03-06-dassault-aviation-reduction-capital-cancellation-treasury) |
| Europe | Euronext Oslo Børs (`XOSL`) | KOG | [Kongsberg Gruppen](https://live.euronext.com/en/products/equities/company-news/2026-07-13-q2-2026-kongsberg-delivers-strong-second-quarter) |

### Yahoo symbols

Every company has `yahooSymbol`, the symbol Yahoo Finance uses. U.S. listings (`XNAS`, `XNYS`) use the ticker unchanged. The European suffixes in use are `XETR` `.DE`, `XPAR` `.PA`, `XMIL` `.MI`, `XAMS` `.AS`, `XLON` `.L`, `XSTO` `.ST`, and `XOSL` `.OL`. BAE's exchange ticker `BA.` maps to `BA.L`, and Saab's `SAAB B` maps to `SAAB-B.ST`. The 2026-12-12 live candle update covered the original 44 listings. [Yahoo BAE quote](https://de.finance.yahoo.com/quote/BA.L/) · [Yahoo Saab quote](https://finance.yahoo.com/quote/SAAB-B.ST/)

### Call types and source types

`CALL_TYPES` lists the kinds of external call recorded in the [call log](GlobalType.md#call-log-types): `sentiment` and `news`. A new kind of call, such as one that searches a single social network, adds one value.

`SOURCE_TYPES` classifies where a piece of information comes from, whatever the channel, so results can later be compared by source type to find the most useful or predictive ones. The platform (X, YouTube, and so on) is not stored: only the kind of source is. Each prompt's source table carries a "type" column using these values.

| Value | Meaning | Examples |
| --- | --- | --- |
| `company` | Official communication by the company itself. | Press release or newsroom post on its own site. |
| `filing` | Mandatory filing or disclosure to a market authority. | SEC 8-K, 10-K, 10-Q; European regulatory announcements. |
| `earnings_call` | Earnings call, transcript, or investor presentation. | Quarterly results call. |
| `regulator` | Public authority other than a market filing. | Government, antitrust, export-control, or defense-ministry notice. |
| `press` | General or financial news outlet. | Reuters, Bloomberg, Financial Times. |
| `trade_press` | Specialist outlet for one industry. | Defense News, AutoNews, SemiAnalysis-style trade sites. |
| `newswire` | Press release distribution service. | Business Wire, PR Newswire, GlobeNewswire. |
| `research` | Academic, institutional, or independent study. | Research paper, think-tank report. |
| `analyst` | Broker or rating-agency view. | Analyst note, price-target change, credit rating. |
| `social_post` | Post on a social network. | X, Instagram, LinkedIn, Reddit post by anyone. |
| `video` | Video or audio content. | YouTube video, podcast. |
| `blog` | Independent blog or newsletter. | Substack, personal or company-unaffiliated blog. |
| `forum` | Discussion board or community thread. | Stocktwits, specialist forums. |
| `peer` | Another company's statement about the target company. | A supplier or customer's announcement. |
| `other` | Anything that fits none of the above. | Use sparingly. |

## Dependencies

- Uses: GlobalType (SHR-01).
- Used by: GlobalType (SHR-01), which derives the `Sector` type from the sector list.
- Read by: Auspex Global functions (AUS-02) selects companies by sector and reads the default sentiment windows. Scripts (EMP-02) supply companies to Adeptus Financiorum, and MainApp (EMP-01) serves the lists to Imperial Light. Auspex Call functions (AUS-01) and Librarium Communication (LIB-03) use the sector identifiers for validation. `CALL_TYPES` and `SOURCE_TYPES` are read by TableBuilder (LIB-02), for its table rules, and by Auspex (`callDeepSeekNews`, `readNewsItems`).

## Verification

Type-check the company list against `ReadonlyArray<Company>` and confirm that `Sector` derives from `SECTORS`. Verify that the list contains the agreed companies, every company has a declared sector and a ticker and exchange for its tracked listing, and both company IDs and exchange–ticker pairs are unique. Verify that every company has a `yahooSymbol` that follows the rule above.

The automotive integration check confirmed all ten approved companies, their declared sector, and uniqueness of company IDs and exchange–ticker pairs across the Shared list.

The hardware integration check confirmed all 20 approved listings, the four dual memberships, and uniqueness of company IDs and exchange–ticker pairs across the 44 canonical records.

The defense integration check confirmed the 20 approved listings and their market-data symbols in Shared. Company IDs, exchange–ticker pairs, and Yahoo symbols were unique across all 64 records.

See the [Auspex batch verification](../Auspex/GlobalFunctions.md#verification) for checks of the Shared default windows.
