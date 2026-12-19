// Defines the limits of the daily news sentiment workflow.
/** Most recent articles of one company and day sent to the model. */
export const MAX_ARTICLES_PER_DAY = 30;
/** Company-days rated before their results are saved. */
export const SAVE_CHUNK_SIZE = 50;
/** Safety guard against huge texts, such as 50,000-character call transcripts: characters of one article sent to the model. */
export const MAX_ARTICLE_CHARS = 20_000;
