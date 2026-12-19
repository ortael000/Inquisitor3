// Tests the choice of companies by sector name.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMPANIES } from "../../ValueList/Companies.ts";
import { SECTORS } from "../../ValueList/Sectors.ts";
import { selectCompanyFromSector } from "../selectCompanyFromSector.ts";

const ids = (sectorName: string): string[] => selectCompanyFromSector(sectorName).map(company => company.companyId);

test("all returns every company once with its own sector", () => {
  assert.deepEqual(selectCompanyFromSector("all"), COMPANIES);
  assert.equal(new Set(ids("all")).size, COMPANIES.length);
});

test("a sector returns only its companies", () => {
  assert.deepEqual(ids("nasdaq-ai"), COMPANIES.filter(c => c.sector === "nasdaq-ai").map(c => c.companyId));
});

test("the extra hardware companies are included with the sector asked for", () => {
  const selected = selectCompanyFromSector("semiconductors-hardware");
  for (const id of ["amd", "broadcom", "micron-technology", "nvidia"]) assert.ok(ids("semiconductors-hardware").includes(id), id);
  assert.ok(selected.every(company => company.sector === "semiconductors-hardware"));
});

test("an unknown name lists the valid ones", () => {
  assert.throws(() => selectCompanyFromSector("banking"),
    new Error(`Unknown sector "banking". Provide one of: all, ${SECTORS.join(", ")}.`));
});
