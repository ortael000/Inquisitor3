// Lists the layouts with their labels, colour scheme, control size and chart colours, and reads a saved layout name safely.
import type { LayoutDefinitionType, LayoutNameType } from "../../types/layoutTypes.ts";

const SANS = "Aptos, 'Segoe UI Variable Text', 'Segoe UI', Roboto, sans-serif";
const MONO = "'Cascadia Mono', 'SF Mono', Consolas, 'Liberation Mono', monospace";
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";

export const LAYOUT_DEFINITIONS: LayoutDefinitionType[] = [
  {
    name: "desk",
    label: "Desk",
    colorScheme: "dark",
    controlSize: "xs",
    chartTheme: {
      background: "#121722",
      text: "#8e9ab0",
      grid: "#1a2130",
      border: "#283146",
      candleUp: "#35d39a",
      candleDown: "#ff6b78",
      volume: "#3b4a66",
      bandNeutral: "#3a4660",
      fontFamily: MONO,
    },
  },
  {
    name: "studio",
    label: "Studio",
    colorScheme: "light",
    controlSize: "sm",
    chartTheme: {
      background: "#ffffff",
      text: "#5b6478",
      grid: "#eef0f7",
      border: "#e3e6f0",
      candleUp: "#12a06f",
      candleDown: "#e0453d",
      volume: "#b4bbd6",
      bandNeutral: "#d6d9e6",
      fontFamily: SANS,
    },
  },
  {
    name: "report",
    label: "Report",
    colorScheme: "light",
    controlSize: "md",
    chartTheme: {
      background: "#fbf8f1",
      text: "#5a5247",
      grid: "#eee8da",
      border: "#d6cdb9",
      candleUp: "#2f7d5b",
      candleDown: "#a8392a",
      volume: "#c3b9a3",
      bandNeutral: "#d9d1bf",
      fontFamily: SERIF,
    },
  },
  {
    name: "imperium",
    label: "Imperium",
    colorScheme: "dark",
    controlSize: "sm",
    chartTheme: {
      background: "#141a16",
      text: "#a39c84",
      grid: "#1d241f",
      border: "#3d3524",
      candleUp: "#86b36a",
      candleDown: "#d4503f",
      volume: "#4d4832",
      bandNeutral: "#3d4238",
      fontFamily: SERIF,
    },
  },
];

export const DEFAULT_LAYOUT_NAME: LayoutNameType = "studio";

/** Returns the layout with this name, or the default one for any other value, such as an old or corrupted saved value. */
export function parseLayoutName(value: unknown): LayoutNameType {
  const match = LAYOUT_DEFINITIONS.find((layout) => layout.name === value);
  return match === undefined ? DEFAULT_LAYOUT_NAME : match.name;
}

export function getLayoutDefinition(name: LayoutNameType): LayoutDefinitionType {
  const match = LAYOUT_DEFINITIONS.find((layout) => layout.name === name);
  if (match === undefined) throw new Error(`Unknown layout "${name}"`);
  return match;
}
