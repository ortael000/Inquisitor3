// Wraps the app in its providers: the chosen layout, Mantine styles, the TanStack Query cache, the Explorer picks and the router.
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { LayoutChoiceProvider, useLayoutChoice } from "../layouts/layoutChoice.tsx";
import { ExplorerFiltersProvider } from "../pages/explorer/mainExplorerPage.tsx";
import createAppRouter from "./router.tsx";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: FIVE_MINUTES_MS, retry: 1, refetchOnWindowFocus: false } },
});
const router = createAppRouter();

/** Mantine follows the layout: the Desk layout is dark. */
function ThemedApp() {
  const { layout } = useLayoutChoice();
  return (
    <MantineProvider forceColorScheme={layout.colorScheme}>
      <QueryClientProvider client={queryClient}>
        <ExplorerFiltersProvider>
          <RouterProvider router={router} />
        </ExplorerFiltersProvider>
      </QueryClientProvider>
    </MantineProvider>
  );
}

export default function App() {
  return (
    <LayoutChoiceProvider>
      <ThemedApp />
    </LayoutChoiceProvider>
  );
}
