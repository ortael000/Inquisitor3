// Describes the columns of a stored table, from which both the SQL table and its row type are made.

export interface TableColumn {
  type: "TEXT" | "REAL" | "INTEGER";
  /** The integer id assigned by storage, and the table's primary key. */
  isId?: boolean;
  /** The column accepts NULL and the field's type includes null. */
  nullable?: boolean;
  /** The only accepted values. They also narrow the field's type, like `equals`. */
  values?: readonly (string | number)[];
  equals?: string;
  greaterThan?: number;
  atLeast?: number;
  /** Text with at least one character other than spaces. */
  nonBlank?: boolean;
  /** Text in YYYY-MM-DD format. */
  isDay?: boolean;
  /** Text holding a JSON object. */
  jsonObject?: boolean;
  /** Stored as 0 or 1, a boolean in the field's type. */
  isBoolean?: boolean;
  unique?: boolean;
  /** Target of a foreign key, such as `"other_table" (id)`. */
  references?: string;
  defaultValue?: string;
}

// A column whose field type cannot be read from its rules is written
// `{ type: "TEXT" } as TableColumn & { valueType: Sector }`. The property exists only for the type.

type ColumnValue<Column> =
  Column extends { valueType: infer Value } ? Value :
  Column extends { isBoolean: true } ? boolean :
  Column extends { equals: infer Value } ? Value :
  Column extends { values: readonly (infer Value)[] } ? Value :
  Column extends { type: "TEXT" } ? string :
  number;

/** The row type of a column description: one required field per column. */
export type TableRow<Columns> = {
  -readonly [Name in keyof Columns]:
    Columns[Name] extends { nullable: true } ? ColumnValue<Columns[Name]> | null : ColumnValue<Columns[Name]>;
};
