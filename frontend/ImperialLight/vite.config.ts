// Configures the Vite build and dev server for the Imperial Light front end.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
});
