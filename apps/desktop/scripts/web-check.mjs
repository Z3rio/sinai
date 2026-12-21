// Opens the built web version (dist-web, from `pnpm web:build`) in headless Chrome and waits for
// the first chapter to show: the engine, the modules and the worker, working in a browser, with
// modules sent both ways a host may send a .gz file. The app manifest must read. Then, once the
// service worker has kept everything, the server goes away and the page must open again. CI runs
// it; CHROME names the browser when it is not where this looks.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist-web/", import.meta.url));
const PORT = 4173;
const DEBUG = 9229;
const EXPECTED = "In the beginning was the Word";
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

// Served from a folder, not the top, as it may be once it is online.
const FOLDER = "/sinai/";
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://here").pathname);
  const file = resolve(dist, `./${path.slice(FOLDER.length) || "index.html"}`);
  try {
    if (!path.startsWith(FOLDER)) throw new Error("outside");
    if (!file.startsWith(dist.replace(/[\\/]$/, "") + sep)) throw new Error("outside");
    const body = await readFile(file);
    const headers = { "content-type": TYPES[extname(file)] ?? "application/octet-stream" };
    // Some hosts send a .gz file with Content-Encoding: gzip, so the browser unpacks it on the
    // way: the KJV comes so, the other modules as they are.
    if (basename(file).startsWith("kjv.")) headers["content-encoding"] = "gzip";
    response.writeHead(200, headers);
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(PORT);

const chrome =
  process.env.CHROME ??
  {
    win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  }[process.platform] ??
  "google-chrome";
const browser = spawn(chrome, [
  "--headless=new",
  `--remote-debugging-port=${DEBUG}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "sinai-web-check-"))}`,
  "--no-first-run",
  "about:blank",
]);

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function check() {
  let page;
  for (let tries = 0; page === undefined && tries < 50; tries++) {
    await wait(200);
    page = await fetch(`http://127.0.0.1:${DEBUG}/json/new?http://localhost:${PORT}${FOLDER}`, {
      method: "PUT",
    })
      .then((answer) => answer.json())
      .catch(() => undefined);
  }
  if (page === undefined) throw new Error(`${chrome} did not start.`);
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((open) => socket.addEventListener("open", open, { once: true }));
  const problems = [];
  const waiting = new Map();
  let next = 0;
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.exceptionThrown") {
      problems.push(message.params.exceptionDetails.exception?.description ?? "an exception");
    } else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      problems.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
    }
    waiting.get(message.id)?.(message.result);
  });
  const send = (method, params = {}) =>
    new Promise((answer) => {
      waiting.set(++next, answer);
      socket.send(JSON.stringify({ id: next, method, params }));
    });
  await send("Runtime.enable");
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression }))?.result?.value;
  /** Waits for `test` to hold, and says how long it took; or fails with `failure`. */
  const until = async (test, failure) => {
    const started = Date.now();
    while (Date.now() - started < 120_000) {
      if (await test()) return Date.now() - started;
      await wait(500);
    }
    const shown = String(await evaluate("document.body.innerText")).slice(0, 600);
    throw new Error(`${failure} The page shows:\n${shown}\n${problems.join("\n")}`);
  };
  const showsJohn = async () =>
    String(await evaluate("document.body.innerText")).includes(EXPECTED);

  const online = await until(showsJohn, `No "${EXPECTED}" after two minutes.`);
  console.log(`The web version shows John 1 after ${online} ms.`);
  const manifest = await send("Page.getAppManifest");
  if (!manifest?.url || manifest.errors?.length) {
    throw new Error(`The manifest does not read: ${JSON.stringify(manifest?.errors ?? manifest)}`);
  }
  await until(
    () => evaluate("navigator.serviceWorker.controller !== null"),
    "The service worker did not take over.",
  );
  server.closeAllConnections();
  server.close();
  // The old page shows John too, until the new one replaces it.
  await evaluate("window.before = true");
  await send("Page.reload");
  const reloaded = async () => (await evaluate("window.before === undefined")) && showsJohn();
  const offline = await until(reloaded, "Without the server, the page did not open.");
  console.log(`Without the server, it opens again after ${offline} ms.`);
}

try {
  await check();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  browser.kill();
  server.close();
}
