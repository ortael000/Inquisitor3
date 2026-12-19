// Exports a read-only snapshot of all Librarium tables to an Excel workbook in Downloads.
import { execFileSync } from "node:child_process";
import { constants, copyFileSync, mkdirSync, mkdtempSync, openSync, closeSync, writeFileSync, writeSync, rmSync, existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getDatabasePath } from "../../Config/emperorConfig.ts";

const MAX_CELL_LENGTH = 32_767;
const MAX_DATA_ROWS = 1_048_575;
const spreadsheetNamespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationshipNamespace = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageNamespace = "http://schemas.openxmlformats.org/package/2006/relationships";
const xmlDeclaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function escapeXml(value: string): string {
  return value.replace(/_x[\da-f]{4}_/gi, match => `_x005F_${match.slice(1)}`)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, character => `_x${character.charCodeAt(0).toString(16).padStart(4, "0")}_`)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

function columnName(index: number): string {
  let name = "";
  for (let position = index + 1; position > 0; position = Math.floor((position - 1) / 26)) {
    name = String.fromCharCode(65 + (position - 1) % 26) + name;
  }
  return name;
}

function splitText(value: string): string[] {
  const parts: string[] = [];
  let remaining = value;
  while (remaining.length > MAX_CELL_LENGTH) {
    let end = MAX_CELL_LENGTH;
    const lastCodeUnit = remaining.charCodeAt(end - 1);
    if (lastCodeUnit >= 0xD800 && lastCodeUnit <= 0xDBFF) end--;
    parts.push(remaining.slice(0, end));
    remaining = remaining.slice(end);
  }
  parts.push(remaining);
  return parts;
}

function cellValues(value: unknown): (string | number | null)[] {
  if (value === null) return [null];
  if (typeof value === "string") return splitText(value);
  if (typeof value === "bigint") {
    const text = value.toString();
    return [text.replace("-", "").length > 15 ? text : Number(value)];
  }
  if (typeof value === "number") return [Number.isFinite(value) ? value : String(value)];
  if (value instanceof Uint8Array) return splitText(Buffer.from(value).toString("base64"));
  throw new Error("Unsupported SQLite value");
}

function rowXml(values: (string | number | null)[], row: number): string {
  const cells = values.map((value, index) => {
    if (value === null) return "";
    const reference = `${columnName(index)}${row}`;
    if (typeof value === "number") return `<c r="${reference}"><v>${value}</v></c>`;
    return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
  });
  return `<row r="${row}">${cells.join("")}</row>`;
}

function writeWorksheet(database: DatabaseSync, table: string, file: string): number {
  const query = database.prepare(`SELECT * FROM ${quoteIdentifier(table)}`);
  query.setReadBigInts(true);
  const columns = query.columns().map(column => column.name);
  const widths = columns.map(() => 1);
  let count = 0;
  for (const row of query.iterate()) {
    count++;
    columns.forEach((column, index) => {
      widths[index] = Math.max(widths[index], cellValues(row[column]).length);
    });
  }
  if (count > MAX_DATA_ROWS) throw new Error(`${table} exceeds Excel's worksheet row limit`);

  const headers = columns.flatMap((column, index) => Array.from({ length: widths[index] }, (_, part) => {
    if (part === 0) return column;
    return `${column}_continuation${part === 1 ? "" : `_${part}`}`;
  }));
  if (headers.length > 16_384) throw new Error(`${table} exceeds Excel's worksheet column limit`);
  if (new Set(headers).size !== headers.length) throw new Error(`${table} has conflicting continuation column names`);
  const range = `A1:${columnName(headers.length - 1)}${count + 1}`;
  const columnFormats = headers.map((header, index) => `<col min="${index + 1}" max="${index + 1}" width="${Math.max(14, Math.min(60, header.length + 5))}" customWidth="1"/>`).join("");
  const handle = openSync(file, "w");
  try {
    writeSync(handle, `${xmlDeclaration}<worksheet xmlns="${spreadsheetNamespace}"><dimension ref="${range}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columnFormats}</cols><sheetData>${rowXml(headers, 1)}`);
    let rowNumber = 1;
    let buffer = "";
    for (const row of query.iterate()) {
      const values = columns.flatMap((column, index) => {
        const parts = cellValues(row[column]);
        return [...parts, ...Array<null>(widths[index] - parts.length).fill(null)];
      });
      buffer += rowXml(values, ++rowNumber);
      if (buffer.length >= 1_000_000) {
        writeSync(handle, buffer);
        buffer = "";
      }
    }
    writeSync(handle, `${buffer}</sheetData><autoFilter ref="${range}"/></worksheet>`);
    if (rowNumber !== count + 1) throw new Error(`Row count changed in ${table}`);
  } finally {
    closeSync(handle);
  }
  return count;
}

// Excel limits a worksheet name to 31 characters, so the _table suffix is left out.
function sheetName(table: string): string {
  return table.replace(/_table$/, "");
}

function writeWorkbookFiles(root: string, tables: string[]): void {
  const writeXml = (name: string, content: string): void => writeFileSync(join(root, name), xmlDeclaration + content);
  writeXml("[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${tables.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  writeXml("_rels/.rels", `<Relationships xmlns="${packageNamespace}"><Relationship Id="rId1" Type="${relationshipNamespace}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  writeXml("xl/workbook.xml", `<workbook xmlns="${spreadsheetNamespace}" xmlns:r="${relationshipNamespace}"><bookViews><workbookView/></bookViews><sheets>${tables.map((table, index) => `<sheet name="${escapeXml(sheetName(table))}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>`);
  writeXml("xl/_rels/workbook.xml.rels", `<Relationships xmlns="${packageNamespace}">${tables.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${relationshipNamespace}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}</Relationships>`);
}

function exportAllTables(): void {
  const downloads = join(homedir(), "Downloads");
  const date = new Date().toISOString().slice(0, 10);
  const baseName = `Inquisitor_Data_${date}`;
  let output = join(downloads, `${baseName}.xlsx`);
  for (let suffix = 2; existsSync(output); suffix++) output = join(downloads, `${baseName}_${suffix}.xlsx`);
  const temporary = mkdtempSync(join(tmpdir(), "inquisitor-excel-"));
  try {
    const root = join(temporary, "workbook");
    mkdirSync(join(root, "xl", "worksheets"), { recursive: true });
    mkdirSync(join(root, "xl", "_rels"));
    mkdirSync(join(root, "_rels"));
    const database = new DatabaseSync(getDatabasePath(), { readOnly: true });
    try {
      database.exec("BEGIN");
      const tables = database.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all().map(row => String(row.name));
      if (tables.length === 0) throw new Error("No database tables found");
      if (tables.some(table => sheetName(table).length > 31 || /[\[\]:*?/\\]/.test(table))) throw new Error("A database table name is invalid as an Excel worksheet name");
      tables.forEach((table, index) => {
        const count = writeWorksheet(database, table, join(root, "xl", "worksheets", `sheet${index + 1}.xml`));
        console.log(`${table}: ${count} rows exported.`);
      });
      database.exec("COMMIT");
      writeWorkbookFiles(root, tables);
    } finally {
      database.close();
    }
    const archive = join(temporary, "export.zip");
    execFileSync("tar", ["-a", "-cf", archive, "-C", root, "[Content_Types].xml", "_rels", "xl"]);
    mkdirSync(downloads, { recursive: true });
    copyFileSync(archive, output, constants.COPYFILE_EXCL);
    console.log(`Excel workbook saved to ${output}`);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

try {
  exportAllTables();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
