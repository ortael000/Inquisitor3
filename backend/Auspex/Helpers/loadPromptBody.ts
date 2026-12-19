// Loads a prompt body after checking its identifier and Markdown header.
import { readFile } from "node:fs/promises";
import type { Company } from "../../Shared/types/domain/CompanyTypes.ts";
import type { Sector } from "../../Shared/types/domain/SectorTypes.ts";
import { isCompanyInSector } from "../../Shared/ValueList/Companies.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const PROMPT_FOLDERS: ReadonlyMap<string, string> = new Map([
  ["sentiment", "SentimentAnalysis"],
  ["news", "NewsCollection"],
  ["dailynews", "DailyNewsSentiment"],
]);

export async function loadPromptBody(
  promptId: string,
  company: Company,
  expectedAnalysisType: string,
): Promise<{ body: string; sector: Sector }> {
  const folder = PROMPT_FOLDERS.get(expectedAnalysisType);
  if (!folder) throw new Error(`Unknown analysis type: ${expectedAnalysisType}.`);

  // Constrain both filename segments before resolving the prompt path.
  const [promptSector, promptType, ...extra] = promptId.split(".");
  const sector = SECTORS.find(value => value === promptSector);
  if (!sector || promptType !== expectedAnalysisType || extra.length > 0) {
    throw new Error(`Unknown ${expectedAnalysisType} prompt identifier: ${promptId}.`);
  }
  if (!isCompanyInSector(company, sector)) throw new Error("The company sector does not match the prompt.");

  let template: string;
  try {
    template = await readFile(new URL(`../Prompts/${folder}/${promptId}.md`, import.meta.url), "utf8");
  } catch {
    throw new Error(`The prompt ${promptId} could not be read.`);
  }

  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(template);
  if (!frontMatter || !new RegExp(`^sector:[ \\t]*${sector}[ \\t]*\\r?$`, "m").test(frontMatter[1]) ||
      !new RegExp(`^analysisType:[ \\t]*${expectedAnalysisType}[ \\t]*\\r?$`, "m").test(frontMatter[1])) {
    throw new Error("The prompt header does not match the prompt identifier.");
  }
  return { body: template.slice(frontMatter[0].length), sector };
}
