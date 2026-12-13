// Lists every page of the app. The router and the menu are both built from this list.
import type { PageEntryType } from "../../types/pageTypes.ts";
import MainExplorerPage from "./explorer/mainExplorerPage.tsx";

const pageRegistry: PageEntryType[] = [
  { path: "/", label: "Explorer", component: MainExplorerPage },
  // Later: { path: "/lab", label: "Lab", component: MainLabPage, devOnly: true },
];

/** The pages to show: a dev-only page is left out of a production build. */
export function getVisiblePages(): PageEntryType[] {
  return pageRegistry.filter((page) => page.devOnly !== true || import.meta.env.DEV);
}

export default pageRegistry;
