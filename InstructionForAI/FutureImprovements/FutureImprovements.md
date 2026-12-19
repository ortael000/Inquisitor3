# Future improvements

Ideas not yet designed or planned. Nothing here is validated or built, except where a section says otherwise.

## Collect, then analyse (news database)

**Status:** the collection step now exists (`npm run run:news-collection`, tables `news_item_table` and `call_log_table` in the main database, with full text). The analysis step that reads the stored news is not built. News is stored in the main SQLite file, not in a separate one.

**Idea:** split sentiment analysis into two separate steps.

1. **Collect and store.** Gather news and articles for the tracked companies and save them in a database. Prefer news APIs or RSS feeds over AI for this step, since they cost few or no tokens. Remove duplicates, because the same story appears in many outlets.
2. **Analyse.** The AI reads the stored articles and produces the sentiment score. It no longer pays for web search on every run.

**Benefits**
- Fewer tokens spent.
- Re-run the analysis with a new prompt or model on the same news.
- Backtest: same news, analysed several ways, compared against prices.
- Keep the source behind each score (traceability).

**Storage estimate:** about 44 companies x 20 articles a day x 5 KB is about 4 MB a day, about 1.5 GB a year raw. Keeping only a short summary per article is about 150 MB a year. A 40 GB server disk is enough for decades. SQLite handles this volume.

**Suggested approach:** a separate SQLite file for news, so backups stay simple and independent from the analysis data.

**Open questions (to decide when designed)**
- Which news sources (APIs, RSS) and their cost and licence terms.
- Raw text or summary only.
- How to deduplicate.
- Which module owns the collection step.
