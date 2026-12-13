// Keeps the layout the user picked, saves it in the browser, shares it with the whole app, and offers the drop-down to change it.
import { Select } from "@mantine/core";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { LayoutDefinitionType, LayoutNameType } from "../../types/layoutTypes.ts";
import { getLayoutDefinition, LAYOUT_DEFINITIONS, parseLayoutName } from "./layoutNames.ts";

const STORAGE_KEY = "inquisitor.layout";

interface LayoutChoiceType {
  layout: LayoutDefinitionType;
  setLayoutName: (name: LayoutNameType) => void;
}

const LayoutChoiceContext = createContext<LayoutChoiceType | null>(null);

function readSavedName(): LayoutNameType {
  try {
    return parseLayoutName(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseLayoutName(null);
  }
}

export function LayoutChoiceProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState<LayoutNameType>(readSavedName);
  const setLayoutName = useCallback((next: LayoutNameType) => {
    setName(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice still applies for this visit when the browser refuses to save it.
    }
  }, []);
  const value = useMemo(() => ({ layout: getLayoutDefinition(name), setLayoutName }), [name, setLayoutName]);
  return <LayoutChoiceContext.Provider value={value}>{children}</LayoutChoiceContext.Provider>;
}

export function useLayoutChoice(): LayoutChoiceType {
  const value = useContext(LayoutChoiceContext);
  if (value === null) throw new Error("useLayoutChoice must be used inside LayoutChoiceProvider");
  return value;
}

/** Drop-down that lets the user switch between the layouts. */
export function LayoutSwitcher() {
  const { layout, setLayoutName } = useLayoutChoice();
  return (
    <Select
      aria-label="Layout"
      w={130}
      size="xs"
      allowDeselect={false}
      data={LAYOUT_DEFINITIONS.map((item) => ({ value: item.name, label: item.label }))}
      value={layout.name}
      onChange={(value) => setLayoutName(parseLayoutName(value))}
    />
  );
}
