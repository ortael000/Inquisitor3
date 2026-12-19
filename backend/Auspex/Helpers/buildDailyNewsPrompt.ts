// Assembles the daily news sentiment prompt for one company and UTC day from the common block, the sector part, and the stored articles.
import type { CompanySentimentNewsInput } from "../../Shared/types/analysis-results/CompanySentimentNewsResultTypes.ts";
import type { NewsItemStored } from "../../Shared/types/news/NewsTypes.ts";
import { MAX_ARTICLE_CHARS } from "../../Shared/ValueList/DailyNewsLimits.ts";
import { isCalendarDate } from "./buildNewsPrompt.ts";

// The common block before the sector part. The company name and the day are filled in.
const commonBlock = (company: string, day: string): string => `You are an equity analyst. You receive the stored news articles about one company, ${company}, published on one UTC day (${day}). You have no web access and no other knowledge to use: judge only these articles.

QUESTION
Do the facts reported in these articles favour ${company}'s business and profitability (positive), hurt them (negative), or neither (neutral)?
Judge facts, not tone: an enthusiastic article about a harmful fact is negative.

WHAT TO KEEP
- Keep only what concerns ${company} or has a concrete effect on it.
- Ignore passages about other companies, unless a competitor, customer, supplier or regulator action directly affects ${company}.
- Ignore price chatter, generic investment advice, lists, and empty, truncated or off-topic articles. They do not count as sources.
- The same event repeated by several articles counts once.

SOURCES (each article has a source type)
- company / newswire: facts and figures are usable; promotional tone is not.
- filing, earnings_call, regulator: most reliable for facts.
- press, trade_press: reliable when independent. If a company release and independent press disagree, trust the independent version.
- analyst, research: opinions; use as supporting evidence only.
- blog, forum, social_post, video: weak; never decisive alone.
- Distinguish: published result, management guidance, third-party estimate, unconfirmed rumour. Weight them in that order.

METHOD
1. List the key facts with figures and dates.
2. Decide for each whether it raises or lowers expected revenue, margins, cash flow or risk for ${company}.
3. Discount what was clearly already expected; weight surprises and guidance changes more.
4. Weigh the facts against each other and conclude.`;

// The score scale and the answer format, after the sector part.
const scoreAndAnswer = `SCORE
-2 very pessimistic: major, confirmed negative facts
-1 pessimistic: negative facts outweigh positive ones
 0 neutral: no useful fact, or effects cancel out
 1 optimistic: positive facts outweigh negative ones
 2 very optimistic: major, confirmed positive facts
Use -2 and 2 rarely. If no article gives usable evidence, answer 0 and say so in the rationale.

ANSWER
Write the rationale in English, even if the articles are in another language.
Return only JSON: {"score": -2|-1|0|1|2, "rationale": "2-3 sentences in English with the key facts, figures and dates"}`;

// The article text when it was fetched, else its summary, cut when it is too long.
function describeArticle(article: NewsItemStored, position: number): string {
  const text = article.fullText ?? article.summaryEn;
  return [
    `Article ${position}`,
    `sourceType: ${article.sourceType}`,
    `title: ${article.title}`,
    `source: ${article.source}`,
    `publishedAt: ${article.publishedAt}`,
    `url: ${article.url}`,
    `text: ${text.length > MAX_ARTICLE_CHARS ? `${text.slice(0, MAX_ARTICLE_CHARS)} [truncated]` : text}`,
  ].join("\n");
}

/** `sectorPart` is the body of the sector prompt file. */
export function buildDailyNewsPrompt(sectorPart: string, input: CompanySentimentNewsInput): string {
  const { company, day, articles } = input;
  if (!sectorPart.trim()) throw new Error("The prompt body must not be blank.");
  if (!company.name.trim()) throw new Error("The company name must not be blank.");
  if (!isCalendarDate(day)) throw new Error("The day must be a real date in YYYY-MM-DD format.");
  if (articles.length === 0) throw new Error("Provide at least one article.");

  return [
    commonBlock(company.name, day),
    sectorPart.trim(),
    scoreAndAnswer,
    `Target company: ${company.name}\nUTC day: ${day}`,
    articles.map((article, index) => describeArticle(article, index + 1)).join("\n\n"),
  ].join("\n\n");
}
