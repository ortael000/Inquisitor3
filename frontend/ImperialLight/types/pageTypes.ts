// Defines the entry that describes one page in the page registry.
import type { ComponentType } from "react";

export interface PageEntryType {
  path: string;
  label: string;
  component: ComponentType;
  /** True for pages shown only in a dev build, such as the future Lab. */
  devOnly?: boolean;
}
