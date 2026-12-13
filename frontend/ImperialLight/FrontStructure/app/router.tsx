// Builds the router from the page registry, so a new page needs no change here.
import { createBrowserRouter } from "react-router-dom";
import MainLayout from "../layouts/mainLayout.tsx";
import { getVisiblePages } from "../pages/pageRegistry.ts";

export default function createAppRouter(): ReturnType<typeof createBrowserRouter> {
  return createBrowserRouter([
    {
      element: <MainLayout />,
      children: getVisiblePages().map((page) => {
        const Page = page.component;
        return { path: page.path, element: <Page /> };
      }),
    },
  ]);
}
