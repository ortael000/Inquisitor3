// Serves stored sentiment results, company market sentiment data rows, companies, and sectors over a local, read-only HTTP API.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import { getDatabasePath, getHost, getPort } from "../Config/emperorConfig.ts";
import { initializeLibrarium } from "../../Librarium/DatabaseInit/InitializeLibrarium.ts";
import { findCompanyMarketSentimentDataRows } from "../../Librarium/Communication/CompanyMarketSentimentDataRow.ts";
import { findCompanySentimentBasicResult } from "../../Librarium/Communication/CompanySentimentBasicResult.ts";
import type { CompanySentimentBasicResultFilters } from "../../Shared/types/analysis-results/CompanySentimentBasicResultTypes.ts";
import type { CompanyMarketSentimentDataRowFilters } from "../../Shared/types/analysis-datasets/CompanyMarketSentimentDataRowTypes.ts";
import { COMPANIES } from "../../Shared/ValueList/Companies.ts";
import { SECTORS } from "../../Shared/ValueList/Sectors.ts";

const filterNames = ["from", "to", "sector", "companyId", "promptId", "windowDays", "latest", "limit"];
const companyMarketSentimentDataRowFilterNames = ["from", "to", "sector", "companyId", "latest", "limit"];
const defaultLimit = 1_000;
const maxSentimentLimit = 5_000;
// Company market sentiment data rows are small, so a full response stays around 12 MB.
const maxCompanyMarketSentimentDataRowLimit = 50_000;
// Browsers on localhost, on any port, may read the API from a dev server.
const localOrigin = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function checkParams(params: URLSearchParams, allowedNames: readonly string[]): void {
  for (const name of new Set(params.keys())) {
    if (!allowedNames.includes(name)) throw new RangeError(`Unknown filter: ${name}.`);
    if (params.getAll(name).length > 1) throw new RangeError(`Send only one ${name}.`);
    if (!params.get(name)?.trim()) throw new RangeError(`${name} cannot be blank.`);
  }
}

function readCompanyMarketSentimentDataRowFilters(params: URLSearchParams): CompanyMarketSentimentDataRowFilters {
  checkParams(params, companyMarketSentimentDataRowFilterNames);
  const { from, to, sector, companyId, latest, limit } = readSharedFilters(params, maxCompanyMarketSentimentDataRowLimit);
  return { from, to, sector, companyId, latest, limit };
}

function readFilters(params: URLSearchParams): CompanySentimentBasicResultFilters {
  checkParams(params, filterNames);
  const shared = readSharedFilters(params, maxSentimentLimit);
  return { ...shared, promptId: params.get("promptId") ?? undefined, windowDays: readPositiveInteger(params, "windowDays") };
}

// Reads the filters both result routes accept; the caller has already checked the parameter names.
function readSharedFilters(params: URLSearchParams, maxLimit: number) {

  const latestParam = params.get("latest");
  if (latestParam !== null && latestParam !== "true" && latestParam !== "false") {
    throw new RangeError("latest must be true or false.");
  }
  const latest = latestParam === "true";

  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  if (!latest && (!from || !to)) throw new RangeError("Both from and to are required unless latest=true.");

  const sectorParam = params.get("sector");
  const sector = SECTORS.find(value => value === sectorParam);
  if (sectorParam !== null && sector === undefined) throw new RangeError("Unknown sector.");

  const limit = readPositiveInteger(params, "limit") ?? defaultLimit;
  if (limit > maxLimit) throw new RangeError(`limit cannot exceed ${maxLimit}.`);

  return {
    from,
    to,
    sector,
    companyId: params.get("companyId") ?? undefined,
    latest,
    limit,
  };
}

function readPositiveInteger(params: URLSearchParams, name: string): number | undefined {
  const text = params.get(name);
  if (text === null) return undefined;
  const value = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value === 0) {
    throw new RangeError(`${name} must be a positive whole number.`);
  }
  return value;
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

function allowLocalOrigin(request: IncomingMessage, response: ServerResponse): void {
  response.setHeader("Vary", "Origin");
  const origin = request.headers.origin;
  if (origin && localOrigin.test(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  }
}

export function createMainAppServer(databasePath: string): Server {
  return createServer((request, response) => {
    allowLocalOrigin(request, response);
    const url = URL.parse(request.url ?? "", `http://${getHost()}:${getPort()}`);
    if (!url) {
      sendJson(response, 400, { error: "Invalid request URL." });
      return;
    }
    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET, OPTIONS");
      sendJson(response, 405, { error: "This API accepts GET." });
      return;
    }

    try {
      switch (url.pathname) {
        case "/api/health":
          sendJson(response, 200, { status: "ok" });
          return;
        case "/api/companies":
          sendJson(response, 200, COMPANIES);
          return;
        case "/api/sectors":
          sendJson(response, 200, SECTORS);
          return;
        case "/api/sentiment-results":
          sendJson(response, 200, findCompanySentimentBasicResult(databasePath, readFilters(url.searchParams)));
          return;
        case "/api/company-market-sentiment-data-rows":
          sendJson(response, 200, findCompanyMarketSentimentDataRows(databasePath, readCompanyMarketSentimentDataRowFilters(url.searchParams)));
          return;
        default:
          sendJson(response, 404, { error: "Unknown route." });
          return;
      }
    } catch (error) {
      if (error instanceof RangeError) {
        sendJson(response, 400, { error: error.message });
        return;
      }
      const dataset = url.pathname === "/api/company-market-sentiment-data-rows" ? "company market sentiment data rows" : "sentiment results";
      console.error(`Could not read ${dataset}:`, error);
      sendJson(response, 500, { error: `Could not read ${dataset}.` });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const databasePath = getDatabasePath();
  const host = getHost();
  const port = getPort();
  initializeLibrarium(databasePath);
  createMainAppServer(databasePath).listen(port, host, () => {
    console.log(`MainApp API listening at http://${host}:${port}`);
  });
}
