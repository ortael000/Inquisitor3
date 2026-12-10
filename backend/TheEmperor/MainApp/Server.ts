// Serves stored sentiment results over a local, read-only HTTP API.
import { createServer, type Server, type ServerResponse } from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findSentimentResults } from "../../Librarium/Communication/SentimentResults.ts";
import type { SentimentResult, SentimentResultFilters } from "../../Shared/types/AnalysisResultTypes.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const host = "127.0.0.1";
const port = 3000;
const route = "/api/sentiment-results";
const filterNames = ["from", "to", "sector", "companyId", "promptId", "windowDays"];

function readFilters(params: URLSearchParams): SentimentResultFilters {
  for (const name of new Set(params.keys())) {
    if (!filterNames.includes(name)) throw new RangeError(`Unknown filter: ${name}.`);
    if (params.getAll(name).length > 1) throw new RangeError(`Send only one ${name}.`);
    if (!params.get(name)?.trim()) throw new RangeError(`${name} cannot be blank.`);
  }

  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) throw new RangeError("Both from and to are required.");

  const sectorParam = params.get("sector");
  const sector = SECTORS.find(value => value === sectorParam);
  if (sectorParam !== null && sector === undefined) throw new RangeError("Unknown sector.");

  const windowParam = params.get("windowDays");
  const windowDays = windowParam === null ? undefined : Number(windowParam);
  if (windowParam !== null && (!/^\d+$/.test(windowParam) || !Number.isSafeInteger(windowDays) || windowDays === 0)) {
    throw new RangeError("windowDays must be a positive whole number.");
  }

  return {
    from,
    to,
    sector,
    companyId: params.get("companyId") ?? undefined,
    promptId: params.get("promptId") ?? undefined,
    windowDays,
  };
}

function sendJson(response: ServerResponse, status: number, body: SentimentResult[] | { error: string }): void {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

export function createSentimentServer(databasePath: string): Server {
  return createServer((request, response) => {
    const url = URL.parse(request.url ?? "", `http://${host}:${port}`);
    if (!url) {
      sendJson(response, 400, { error: "Invalid request URL." });
      return;
    }
    if (url.pathname !== route) {
      sendJson(response, 404, { error: "Unknown route." });
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "This endpoint accepts GET." });
      return;
    }

    try {
      const filters = readFilters(url.searchParams);
      sendJson(response, 200, findSentimentResults(databasePath, filters));
    } catch (error) {
      if (error instanceof RangeError) {
        sendJson(response, 400, { error: error.message });
        return;
      }
      console.error("Could not read sentiment results:", error);
      sendJson(response, 500, { error: "Could not read sentiment results." });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const databasePath = fileURLToPath(new URL("../../Librarium/Database/librarium.sqlite", import.meta.url));
  createSentimentServer(databasePath).listen(port, host, () => {
    console.log(`Sentiment API listening at http://${host}:${port}${route}`);
  });
}
