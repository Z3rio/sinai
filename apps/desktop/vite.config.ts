import process from "node:process";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { UserConfig } from "vite";
import { defineConfig } from "vitest/config";

const host = process.env.TAURI_DEV_HOST;

/**
 * Sinai on the web (`--mode web`): the same interface, with the engine in a worker in place of
 * Tauri (src/web), and the files scripts/web.mjs prepares served beside it.
 */
const web: UserConfig = {
  publicDir: "web-files",
  build: { outDir: "dist-web" },
  server: { port: 1440 },
  resolve: {
    alias: [
      { find: /^@tauri-apps\/api\/core$/, replacement: "/src/web/core.ts" },
      {
        find: /^@tauri-apps\/(api\/(app|window|webviewWindow|event)|plugin-dialog)$/,
        replacement: "/src/web/shell.ts",
      },
    ],
  },
  worker: { format: "es" },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // Tauri prints Rust compiler errors to the same terminal; clearing it would hide them.
  clearScreen: false,
  server: {
    // Tauri loads the dev server from a fixed address, so a busy port must fail loudly.
    port: 1420,
    strictPort: true,
    host: host ?? false,
    ...(host ? { hmr: { protocol: "ws", host, port: 1421 } } : {}),
    watch: { ignored: ["**/src-tauri/**"] },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    css: false,
  },
  ...(mode === "web" ? web : {}),
}));
