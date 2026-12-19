# Naming conventions

Scope: every new or renamed identifier (type, function, file, SQL table, SQL column, stored value, npm script, prompt folder).

## Grammar

`Verb Scope Subject Variant Window Role` — fixed order, omit non-applicable blocks, never reorder.

## Rules

- MUST build names from the vocabulary below.
- If a concept has no word in the vocabulary (new element, sentiment kind, analysis kind): MUST ask the owner explicitly, propose the word and its block, and wait for approval. After approval, MUST add it to the vocabulary table in the same task. NEVER use an unlisted word before that.
- MUST give one word one meaning. NEVER create a synonym for a listed word.
- MUST use singular nouns, including SQL tables.
- MUST NOT put provider names (DeepSeek, Yahoo) in names.
- MUST use one verb per function name, as first word.
- MUST use the same blocks, same order, in the type, table, file, script and prompt folder of one concept.
- MUST end every SQL table name with `_table`. MUST NOT use `_table` in types, functions or files.
- A type describes one row. A table holds many rows. Table name = snake_case of the type name, with a trailing `Row` removed, plus `_table`.
- Column names MUST use the same blocks. Omit blocks already given by the table name (a column in `company_sentiment_basic_result_table` drops `Company`). MUST NOT repeat the table name in a column.

## Vocabulary

The vocabulary is open: the owner extends it (see Rules).

| Block | Word | Meaning |
| --- | --- | --- |
| Verb | `call` | one DeepSeek request |
| Verb | `batch` | many requests for a list of companies |
| Verb | `select` | pick from a fixed list |
| Verb | `run` | script entry point only |
| Verb | `fetch` | non-AI external data |
| Verb | `build` | make prompt or object |
| Verb | `read` | parse a response |
| Verb | `save` / `find` | database write / read |
| Verb | `refresh` | rebuild derived data |
| Verb | `clean` | apply fixed cleaning rules to stored data |
| Verb | `export` | write stored data to a file for use outside the app |
| Verb | `backup` | write a dated recovery copy of the database |
| Scope | `Company` | one company. Omit when the item belongs to several (`news_item`). |
| Scope | `Sector` | one sector |
| Scope | `Market` | reserved for later |
| Link | `From` | where a list comes from, before its Scope (`selectCompanyFromSector`) |
| Subject | `Sentiment`, `NewsCollection`, `NewsItem`, `MarketCandle`, `MarketSentimentData`, `Analysis` (any DeepSeek analysis run per company: sentiment basic, sentiment news, news collection, future kinds) | main thing |
| Subject | `Table`, `Column` | a stored table and its columns, in code that describes or builds them. Not the `_table` suffix. |
| Variant | `Basic`, `News` | kind of sentiment |
| Window | `1d`, `7d` | time window of an aggregate. After Variant, before Role. New windows use number + unit (`h`, `d`). |
| Role | `Result`, `Input`, `Filters` | stored output / input / filter |
| Role | `Row` | one row of a table. Types only. Never in a table name. |
| State | `Raw`, `Clean`, `Stored`, `New`, `Pending` | stage of an item, placed right after Subject |

## Casing

| Layer | Format | Example |
| --- | --- | --- |
| Type, interface | PascalCase | `CompanySentimentBasicResult` |
| Function, variable | camelCase | `batchCompanyAnalysis` |
| File | name of its main export; tests in `tests/` | `CompanySentimentBasicResult.ts` |
| SQL table | snake_case + `_table` suffix | `company_sentiment_basic_result_table` |
| SQL column, TS field | camelCase, blocks as above | `sentimentBasic7d`, `sentimentNews1d` |
| Stored value | kebab-case | `'company-sentiment-basic'` |
| npm script | `verb:subject-variant[:detail]` kebab-case | `run:sentiment-basic` |
| Prompt folder | PascalCase, no verb | `CompanySentimentBasic/` |

## Examples

| Wrong | Right |
| --- | --- |
| `runCallSentiment` | `callCompanySentimentBasic` |
| `callDeepSeekDailyNews` | `callCompanySentimentNews` |
| `sentiment_results` | `company_sentiment_basic_result_table` |
| `company_market_sentiment_data_row` (table) | `company_market_sentiment_data_table` (type stays `CompanyMarketSentimentDataRow`) |
| `sentiment7Days`, `newsSentimentDay` | `sentimentBasic7d`, `sentimentNews1d` |

## Checklist

1. Choose the Verb, or none for a type or table.
2. Add Scope and Subject.
3. Add Variant, Window and Role if they apply.
4. Search the repo for existing names with the same blocks. Reuse them.
5. Apply the layer's casing. Add `_table` for a SQL table.
6. Mirror the name across type, table, file, script, prompt folder.
7. If a concept has no word: STOP, ask the owner with a proposed word and block. After approval, add it to the Vocabulary table.
8. If the name is stored (table, column, stored value): STOP. Requires backup, migration and owner approval.
