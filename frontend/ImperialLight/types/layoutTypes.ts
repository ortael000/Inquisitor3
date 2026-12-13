// Defines the layouts the user can switch between and the settings each one carries.
import type { ChartThemeType } from "../DataVisualiser/types/chartThemeTypes.ts";

export type LayoutNameType = "desk" | "studio" | "report" | "imperium";

export type ColorSchemeType = "light" | "dark";

export type ControlSizeType = "xs" | "sm" | "md";

export interface LayoutDefinitionType {
  name: LayoutNameType;
  label: string;
  colorScheme: ColorSchemeType;
  controlSize: ControlSizeType;
  chartTheme: ChartThemeType;
}
