// Opens the built web version (dist-web, from `pnpm web:build`) in headless Chrome and waits for
// the first chapter to show: the engine, the modules and the worker, working in a browser, with
// modules sent both ways a host may send a .gz file. The app manifest must read. A chapter's own
// address must come ready-made, with its text and its guide, before any script runs, and the
// app must then open on that chapter in that translation; and so must a question on Learn, with the
// verses it quotes. Then, once the service worker has
// kept everything, the server goes away and the chapter's address must open again. Before all
// that, every drawing an app fetches for a film must be in the build, as the app expects it. CI
// runs it; CHROME names the browser when it is not where this looks.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist-web/", import.meta.url));

// The apps fetch a film's drawings from here, each by its name with the start of its checksum,
// and keep only what matches (src-tauri/src/films.rs, which has the checksums from the drawings
// themselves). So every drawing in the films' folders must be here, as it is there.
const art = fileURLToPath(new URL("../src/film/art/", import.meta.url));
const sum = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const films = readdirSync(art);
if (films.length === 0) throw new Error("There are no films to look for in the build.");
for (const film of films) {
  for (const name of readdirSync(`${art}${film}`).filter((name) => name.endsWith(".webp"))) {
    const sha256 = sum(`${art}${film}/${name}`);
    const file = `films/${film}/${name.slice(0, -5)}.${sha256.slice(0, 12)}.webp`;
    if (sum(`${dist}${file}`) !== sha256) {
      throw new Error(`${file} is not the drawing the apps expect.`);
    }
  }
}
console.log(`The drawings of ${films.length} films are as the apps expect them.`);
const PORT = 4173;
const DEBUG = 9229;
const EXPECTED = "In the beginning was the Word";
// A chapter's own address, in a translation that is not the one the app starts in.
const CHAPTER = "bsb/john/3";
const CHAPTER_WORDS = "one and only Son";
const NEXT = "bsb/john/4";
// A question's, with words of its own, of a verse it quotes and of the title.
const QUESTION = "learn/what-is-hell";
const QUESTION_WORDS = ["Gehenna", "everlasting punishment"];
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

// Served from the folder it is in online, where an address without an ending is a page
// (.github/workflows/ci.yml): kjv/john/3 is the file kjv/john/3.html.
const FOLDER = "/read/";
// The first Bible asked for stops halfway, as downloads do on a train: the app begins it again.
let stalled = false;
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://here").pathname);
  const name = path.slice(FOLDER.length) || "index.html";
  const file = resolve(dist, `./${extname(name) === "" ? `${name}.html` : name}`);
  try {
    if (!path.startsWith(FOLDER)) throw new Error("outside");
    if (!file.startsWith(dist.replace(/[\\/]$/, "") + sep)) throw new Error("outside");
    const body = await readFile(file);
    const headers = { "content-type": TYPES[extname(file)] ?? "application/octet-stream" };
    // Some hosts send a .gz file with Content-Encoding: gzip, so the browser unpacks it on the
    // way: the KJV comes so, the other modules as they are.
    if (basename(file).startsWith("kjv.")) headers["content-encoding"] = "gzip";
    response.writeHead(200, headers);
    if (basename(file).startsWith("kjv.") && !stalled) {
      stalled = true;
      response.write(body.subarray(0, body.length / 2));
      return;
    }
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
const profile = mkdtempSync(join(tmpdir(), "sinai-web-check-"));
const browser = spawn(chrome, [
  "--headless=new",
  `--remote-debugging-port=${DEBUG}`,
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "about:blank",
]);
let said = "";
browser.stderr.on("data", (part) => {
  said += part;
});
browser.on("error", (error) => {
  said += error.message;
});

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function check() {
  let page;
  // Up to a minute: on a machine just made, Chrome's first start can be slow.
  for (let tries = 0; page === undefined && tries < 300; tries++) {
    await wait(200);
    page = await fetch(`http://127.0.0.1:${DEBUG}/json/new?http://localhost:${PORT}${FOLDER}`, {
      method: "PUT",
    })
      .then((answer) => answer.json())
      .catch(() => undefined);
  }
  if (page === undefined) throw new Error(`${chrome} did not start. It said:\n${said}`);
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
  // A first opening is welcomed, in Today's place: each of its questions is skipped, as a reader
  // may, and Today is what follows.
  const skipWelcome = `[...document.querySelectorAll(".welcome button")]
    .find((button) => button.textContent.trim() === "Skip")?.click()`;
  // On the one day of the year whose own chapter is John 1 (the second day of Christmas), Today
  // has one row for the season and the reading, with the season's words and not the chapter's:
  // that row is pressed, and the chapter it opens has them.
  const openSeason = `document.querySelector('[aria-label$=": John 1"]:not([aria-label^="Read"])')?.click()`;
  const showsJohn = async () => {
    await evaluate(skipWelcome);
    await evaluate(openSeason);
    return String(await evaluate("document.body.innerText")).includes(EXPECTED);
  };

  const online = await until(showsJohn, `No "${EXPECTED}" after two minutes.`);
  console.log(`The web version shows John 1 after ${online} ms.`);
  // Where God speaks, and over a film, the page is dark in the light theme too, and its words are
  // light. Only the built styles can show it: they settle light-dark() otherwise than the source.
  for (const dark of ['data-by="god"', "data-film"]) {
    const tones = await evaluate(`(() => {
      const page = document.documentElement;
      const [theme, box] = [page.dataset.theme, document.createElement("div")];
      page.dataset.theme = "light";
      const words = ["ink", "muted", "accent"].map((tone) => '<i style="color: var(--' + tone + ')"></i>').join("");
      box.innerHTML = '<div class="listening tint" ${dark}>' + words + '</div><div class="window-controls">' + words + "</div>";
      document.body.append(box);
      const tones = [...box.querySelectorAll("i")].slice(0, 5).map((word) => getComputedStyle(word).color);
      box.remove();
      if (theme === undefined) delete page.dataset.theme;
      else page.dataset.theme = theme;
      return tones.join(" ");
    })()`);
    const light = [...String(tones).matchAll(/oklch\((\S+)/g)].map(([, tone]) => Number(tone));
    if (light.length !== 5 || light.some((tone) => tone < 0.7)) {
      throw new Error(`Dark words on the dark page of .listening[${dark}]: ${tones}`);
    }
  }
  const manifest = await send("Page.getAppManifest");
  if (!manifest?.url || manifest.errors?.length) {
    throw new Error(`The manifest does not read: ${JSON.stringify(manifest?.errors ?? manifest)}`);
  }
  await until(
    () => evaluate("navigator.serviceWorker.controller !== null"),
    "The service worker did not take over.",
  );

  // The chapter's page as the server sends it: what a search engine reads.
  const address = `http://localhost:${PORT}${FOLDER}${CHAPTER}`;
  const sent = await (await fetch(address)).text();
  for (const part of [
    CHAPTER_WORDS,
    'class="chapter-about-point"',
    `<link rel="canonical" href="https://www.sinaibible.com${FOLDER}${CHAPTER}">`,
  ]) {
    if (!sent.includes(part)) throw new Error(`The page at ${CHAPTER} comes without ${part}`);
  }
  // The app opens on it, takes the ready-made page's place, and keeps the address.
  const showsChapter = () =>
    evaluate(
      `document.getElementById("ahead") === null &&
        document.body.innerText.includes(${JSON.stringify(CHAPTER_WORDS)}) &&
        location.pathname === ${JSON.stringify(FOLDER + CHAPTER)}`,
    );
  // In the moment it does, the text is there with its guide above it, so nothing moves.
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `(() => {
      let ahead = false;
      const look = () => {
        if (document.getElementById("ahead") !== null) ahead = true;
        else if (ahead) {
          window.whole = [".chapter-about", ".verse"].every((part) => document.querySelector(part));
          return;
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    })()`,
  });
  await send("Page.navigate", { url: address });
  const opened = await until(showsChapter, `The app did not open on ${CHAPTER}.`);
  if (!(await evaluate("window.whole"))) {
    throw new Error("The app took the page's place before its chapter and guide were there.");
  }
  console.log(`The app opens on ${CHAPTER} after ${opened} ms.`);
  // The browser's Back goes to the chapter before, not out of Sinai.
  await evaluate(`document.querySelector('[aria-label^="Next chapter"]').click()`);
  await until(
    () => evaluate(`location.pathname === ${JSON.stringify(FOLDER + NEXT)}`),
    `The address did not go on to ${NEXT}.`,
  );
  await evaluate("history.back()");
  await until(showsChapter, `Back did not return to ${CHAPTER}.`);
  console.log(`Back returns from ${NEXT}.`);

  // A question on Learn, the same: whole as it is sent, and whole when the app takes its place.
  const asked = await (await fetch(`http://localhost:${PORT}${FOLDER}${QUESTION}`)).text();
  for (const part of [
    ...QUESTION_WORDS,
    `<link rel="canonical" href="https://www.sinaibible.com${FOLDER}${QUESTION}">`,
  ]) {
    if (!asked.includes(part)) throw new Error(`The page at ${QUESTION} comes without ${part}`);
  }
  const learn = `http://localhost:${PORT}${FOLDER}learn`;
  if (!(await (await fetch(learn)).text()).includes(`${FOLDER}${QUESTION}"`)) {
    throw new Error("Learn's page does not lead to its questions.");
  }
  await send("Page.navigate", { url: `http://localhost:${PORT}${FOLDER}${QUESTION}` });
  await until(
    () =>
      evaluate(
        `document.getElementById("ahead") === null &&
          ${JSON.stringify(QUESTION_WORDS)}.every((words) => document.body.innerText.includes(words)) &&
          location.pathname === ${JSON.stringify(FOLDER + QUESTION)}`,
      ),
    `The app did not open on ${QUESTION}.`,
  );
  console.log(`The app opens on ${QUESTION}.`);
  await send("Page.navigate", { url: address });
  await until(showsChapter, `The app did not open on ${CHAPTER} again.`);

  server.closeAllConnections();
  server.close();
  // The old page shows the chapter too, until the new one replaces it.
  await evaluate("window.before = true");
  await send("Page.reload");
  const reloaded = async () =>
    (await evaluate("window.before === undefined")) && (await showsChapter());
  const offline = await until(reloaded, "Without the server, the chapter did not open.");
  console.log(`Without the server, it opens again after ${offline} ms.`);
}

try {
  await check();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  // The browser's profile is some 80 MB a run: gone once the browser is, if its files let go.
  browser.once("exit", () => {
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10 });
    } catch {}
  });
  browser.kill();
  server.close();
}
