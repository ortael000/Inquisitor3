// Starts the React app inside the page's root element.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app.tsx";

const rootElement = document.getElementById("root");
if (rootElement === null) throw new Error("The root element is missing from index.html");

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
