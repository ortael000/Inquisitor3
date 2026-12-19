// Builds the SQL that creates a table and its indexes from the column description.
import type { TableColumn } from "../../Shared/types/domain/TableColumnTypes.ts";

interface TableInput {
  checks?: readonly string[];
  primaryKey?: readonly string[];
  withoutRowid?: boolean;
  /** Some stored schema texts have a quoted table name. A new table does not need it. */
  quotedName?: boolean;
  indexes?: readonly { name: string; columns: readonly string[] }[];
}

// Names and words come from fixed lists in the code, so quoting them directly is safe.
const quote = (value: string | number): string => typeof value === "number" ? String(value) : `'${value}'`;

function buildColumnSql(name: string, column: TableColumn): string {
  const { type, isId, nullable, values, equals, greaterThan, atLeast, nonBlank, isDay, jsonObject, isBoolean,
    unique, references, defaultValue } = column;
  if (isId) return `${name} ${type} PRIMARY KEY`;
  const rules = [
    values && `${name} IN (${values.map(quote).join(", ")})`,
    isBoolean && `${name} IN (0, 1)`,
    equals !== undefined && `${name} = ${quote(equals)}`,
    greaterThan !== undefined && `${name} > ${greaterThan}`,
    atLeast !== undefined && `${name} >= ${atLeast}`,
    nonBlank && `length(trim(${name})) > 0`,
    isDay && `${name} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    jsonObject && `json_valid(${name}) AND json_type(${name}) = 'object'`,
  ];
  return [
    name,
    type,
    !nullable && "NOT NULL",
    unique && "UNIQUE",
    references && `REFERENCES ${references}`,
    defaultValue !== undefined && `DEFAULT ${quote(defaultValue)}`,
    ...rules.map(rule => rule && `CHECK (${rule})`),
  ].filter(Boolean).join(" ");
}

export function buildTable(
  tableName: string,
  columns: Readonly<Record<string, TableColumn>>,
  { checks = [], primaryKey, withoutRowid, quotedName, indexes = [] }: TableInput = {},
): string {
  const lines = [
    ...Object.entries(columns).map(([name, column]) => buildColumnSql(name, column)),
    ...checks.map(check => `CHECK (${check})`),
    ...(primaryKey ? [`PRIMARY KEY (${primaryKey.join(", ")})`] : []),
  ];
  // The layout keeps the stored schema text identical to that of the existing files.
  return `
  CREATE TABLE ${quotedName ? `"${tableName}"` : tableName} (
    ${lines.join(",\n    ")}
  ) STRICT${withoutRowid ? ", WITHOUT ROWID" : ""};
` +
    indexes.map(index => `  CREATE INDEX ${index.name} ON ${tableName} (${index.columns.join(", ")});\n`).join("");
}
