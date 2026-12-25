import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin, UserConfig } from "vite";
import { defineConfig } from "vitest/config";
import { filmArt } from "./scripts/film-art.ts";

const host = process.env.TAURI_DEV_HOST;

/**
 * Sinai on the web (`--mode web`): the same interface, with the engine in a worker in place of
 * Tauri (src/web), and the files scripts/web.mjs prepares served beside it.
 */
/** Where Sinai on the web is served: www.sinaibible.com/read, beside the site. */
const WEB_BASE = "/read/";

const web: UserConfig = {
  // From the top, not relative: every chapter has an address of its own under it
  // (/read/kjv/john/3), and the page's files are found from all of them.
  base: WEB_BASE,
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

/** What a browser tab and a search engine show of the web version; the app's window needs none. */
const webHead: Plugin = {
  name: "sinai-web-head",
  transformIndexHtml: () => [
    // The reader's own theme, before anything is drawn (appearance.ts).
    {
      tag: "script",
      children:
        'try{const{theme:t}=JSON.parse(localStorage["bible.appearance"]);if(t!=="system")document.documentElement.dataset.theme=t}catch{}',
      injectTo: "head-prepend",
    },
    { tag: "link", attrs: { rel: "icon", href: `${WEB_BASE}icon.png` }, injectTo: "head" },
    {
      tag: "link",
      attrs: { rel: "apple-touch-icon", href: `${WEB_BASE}icon-512.png` },
      injectTo: "head",
    },
    {
      tag: "link",
      attrs: { rel: "manifest", href: `${WEB_BASE}manifest.webmanifest` },
      injectTo: "head",
    },
    {
      tag: "meta",
      attrs: {
        name: "description",
        content:
          "Read the Bible in your browser: the King James Version, the Berean Standard Bible and Svenska 1917, with commentaries, cross-references and notes that stay yours.",
      },
      injectTo: "head",
    },
  ],
};

/**
 * The web version's service worker (src/web/service-worker.js), told the page's files and a
 * name for this build. A new page or new modules make a new build, which keeps what is new and
 * lets the old go.
 */
const webOffline: Plugin = {
  name: "sinai-web-offline",
  apply: "build",
  generateBundle(_, bundle) {
    // The prints and what films are made of are fetched as they are shown, and kept from then on.
    const page = Object.keys(bundle)
      .filter((file) => !/\.(webp|mp3)$/.test(file))
      .sort();
    const files = fileURLToPath(new URL("web-files/files.json", import.meta.url));
    const build = createHash("sha256")
      .update(page.join("\n"))
      .update(existsSync(files) ? readFileSync(files) : "")
      .digest("hex")
      .slice(0, 12);
    const worker = readFileSync(
      fileURLToPath(new URL("src/web/service-worker.js", import.meta.url)),
      "utf8",
    );
    this.emitFile({
      type: "asset",
      fileName: "service-worker.js",
      source: worker.replace("__BUILD__", build).replace("__PAGE__", page.join("\\n")),
    });
  },
};

export default defineConfig(({ mode, command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // Every drawing while Sinai is worked on; what a built app has when it is built or tested.
    filmArt(command === "serve" && mode !== "test" && process.env.FILMS !== "app"),
    ...(mode === "web" ? [webHead, webOffline] : []),
  ],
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
