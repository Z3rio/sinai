import { defineConfig } from "vite";

// Relative paths, so the page works wherever it is served from (a project page has a sub-path).
export default defineConfig({
  base: "./",
  server: { port: 1440 },
  build: { rollupOptions: { input: ["index.html", "privacy.html", "support.html"] } },
});
