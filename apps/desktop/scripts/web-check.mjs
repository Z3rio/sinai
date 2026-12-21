// Opens the built web version (dist-web, from `pnpm web:build`) in headless Chrome and waits for
// the first chapter to show: the engine, the modules and the worker, working in a browser. CI
// runs it; CHROME names the browser when it is not where this looks.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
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
  ".woff2": "font/woff2",
};

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://here").pathname);
  const file = resolve(dist, `.${path === "/" ? "/index.html" : path}`);
  try {
    if (!file.startsWith(dist.replace(/[\\/]$/, "") + sep)) throw new Error("outside");
    const body = await readFile(file);
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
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
    page = await fetch(`http://127.0.0.1:${DEBUG}/json/new?http://localhost:${PORT}/`, {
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
  const started = Date.now();
  let shown = "";
  while (Date.now() - started < 120_000) {
    const page = await send("Runtime.evaluate", { expression: "document.body.innerText" });
    shown = String(page?.result?.value ?? "");
    if (shown.includes(EXPECTED)) {
      console.log(`The web version shows John 1 after ${Date.now() - started} ms.`);
      return;
    }
    await wait(500);
  }
  throw new Error(
    `No "${EXPECTED}" after two minutes. The page shows:\n${shown.slice(0, 600)}\n${problems.join("\n")}`,
  );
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
