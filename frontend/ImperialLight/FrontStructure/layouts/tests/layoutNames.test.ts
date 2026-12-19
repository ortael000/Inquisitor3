// Verifies that a saved layout name is accepted only when it names a real layout.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LAYOUT_NAME, getLayoutDefinition, LAYOUT_DEFINITIONS, parseLayoutName } from "../layoutNames.ts";

test("accepts each defined layout name", () => {
  for (const layout of LAYOUT_DEFINITIONS) assert.equal(parseLayoutName(layout.name), layout.name);
});

test("falls back to the default for unknown, empty or non-text values", () => {
  for (const value of ["terminal", "", null, undefined, 3]) assert.equal(parseLayoutName(value), DEFAULT_LAYOUT_NAME);
});

test("has four layouts with unique names, and the default exists", () => {
  assert.equal(new Set(LAYOUT_DEFINITIONS.map((layout) => layout.name)).size, 4);
  assert.equal(getLayoutDefinition(DEFAULT_LAYOUT_NAME).name, DEFAULT_LAYOUT_NAME);
});
