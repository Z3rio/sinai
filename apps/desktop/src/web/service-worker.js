// Sinai on the web, offline: keeps the page, the engine and the modules, so Sinai opens without
// a connection once it has been opened with one. The web build fills in BUILD and PAGE (the
// page's own files) and puts this beside the page (vite.config.ts); core.ts registers it once
// the engine has everything, so keeping them does not slow the first visit's reading.
//
// Every file but the page itself and files.json is named by what it holds, so a kept one is
// never stale: it is used as it is. The page and files.json are asked for each time, and the
// kept ones are used only when there is no connection. Every chapter has an address of its own
// (kjv/john/3), which comes ready-made from the server; without a connection the kept page
// opens in its place, and the app goes to the chapter the address names.

const BUILD = "__BUILD__";
const PAGE = "__PAGE__".split("\n");
/** The page's files, renewed with each build. */
const PAGE_CACHE = `sinai-page-${BUILD}`;
/** The engine and the modules, kept across builds as long as files.json names them. */
const FILES_CACHE = "sinai-files";

const here = (path) => new URL(path, self.registration.scope).href;

/** The engine and modules files.json names now. */
async function filesNamed(files) {
  const { engine, bibles, study } = await files.json();
  return [`${engine}bible_web.js`, `${engine}bible_web_bg.wasm`, ...bibles, ...study].map((named) =>
    here(typeof named === "string" ? named : named.file),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const page = await caches.open(PAGE_CACHE);
      const own = ["", "files.json", "manifest.webmanifest", "icon.png", "icon-512.png"];
      await page.addAll([...own, ...PAGE].map(here));
      const files = await caches.open(FILES_CACHE);
      const named = await filesNamed(await page.match(here("files.json")));
      const kept = new Set((await files.keys()).map((request) => request.url));
      await files.addAll(named.filter((url) => !kept.has(url)));
      await self.skipWaiting();
    })(),
  );
});

// An older build's page, and engine and modules it named that this one does not, go.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("sinai-page-") && name !== PAGE_CACHE) await caches.delete(name);
      }
      const page = await caches.open(PAGE_CACHE);
      const named = new Set(await filesNamed(await page.match(here("files.json"))));
      const files = await caches.open(FILES_CACHE);
      for (const request of await files.keys()) {
        if (!named.has(request.url)) await files.delete(request);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Sync goes to the reader's own server, past this.
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const path = request.url.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (request.mode === "navigate" || path === "index.html" || path === "files.json") {
    const offline = async () =>
      (await caches.match(path === "files.json" ? request : here(""))) ?? Response.error();
    event.respondWith(fetch(request).catch(offline));
  } else {
    event.respondWith(kept(request, path));
  }
});

/** A file named by what it holds: the kept one, or fetched and kept from then on. */
async function kept(request, path) {
  const found = await caches.match(request);
  if (found !== undefined) return found;
  const response = await fetch(request);
  const cache = /^(engine|modules)\//.test(path)
    ? FILES_CACHE
    : /\.(webp|mp3)$/.test(path)
      ? PAGE_CACHE
      : null;
  if (response.ok && cache !== null) {
    await (await caches.open(cache)).put(request, response.clone());
  }
  return response;
}
