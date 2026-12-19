// Applies the full-text rules to the stored news: lists the decisions, and writes them only with --apply.
import { parseArgs } from "node:util";
import { validateFullText } from "../../../Auspex/index.ts";
import { readNewsItemText, updateNewsItemText, type NewsItemTextUpdate } from "../../../Librarium/Communication/NewsItem.ts";
import { getDatabasePath } from "../../Config/emperorConfig.ts";

try {
  const { values } = parseArgs({ options: { apply: { type: "boolean" } } });
  const databasePath = getDatabasePath();
  const updates: NewsItemTextUpdate[] = [];
  const totals = { kept: 0, cleaned: 0, rejected: 0, flagged: 0 };

  for (const row of readNewsItemText(databasePath)) {
    const check = validateFullText(row.fullText, row);
    let decision: string;
    if (check.text === null) {
      totals.rejected++;
      decision = `rejected: ${check.rejectReason}`;
      updates.push({ id: row.id, fullText: null, fetchStatus: "error", fetchError: `invalid text: ${check.rejectReason}` });
    } else if (check.text !== row.fullText.trim()) {
      totals.cleaned++;
      decision = `cleaned banner (${row.fullText.length} -> ${check.text.length})`;
      updates.push({ id: row.id, fullText: check.text });
    } else {
      totals.kept++;
      decision = "kept";
    }
    if (check.flagged) {
      totals.flagged++;
      decision += `, flagged (overlap ${check.overlap.toFixed(2)})`;
    }
    console.log([row.id, row.queriedCompanyId ?? "-", row.source, row.url, row.fullText.length, decision].join(" | "));
  }

  if (values.apply) updateNewsItemText(databasePath, updates);
  console.log(`Totals: ${totals.kept} kept, ${totals.cleaned} cleaned, ${totals.rejected} rejected ` +
    `(${totals.flagged} flagged among the kept or cleaned).`);
  console.log(values.apply
    ? `Applied: ${updates.length} rows written.`
    : "List only, nothing written. Back up the database, then add --apply to write.");
} catch (error) {
  console.error("Cleaning the news texts failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
