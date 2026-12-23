// Sinai on the web: runs the engine (crates/web, built by scripts/web.mjs into web-files) in a
// worker, away from the page. It fetches the modules, the translation the page asks for first so
// reading can start, and answers the interface's commands (core.ts). The reader's notebook is kept
// in the browser's own storage and saved after every command that writes it.

import type { ModuleInfo } from "../types";

/** A command, as core.ts sends it. */
export interface Question {
  id: number;
  command: string;
  args: Record<string, unknown>;
}

/**
 * Its answer, and whether the command wrote the notebook; or, once, that every module is in, so
 * the page may keep them for offline use.
 */
export type Answer =
  | { id: number; ok: true; value: unknown; wrote: boolean }
  | { id: number; ok: false; error: string }
  | { ready: true }
  | Fetching;

/** How much of the first translation has come in, while it does: the reader waits for it. */
export interface Fetching {
  fetched: number;
  total: number;
}

/** What crates/web exports, as wasm-bindgen writes it. */
interface Built {
  default: () => Promise<unknown>;
  importModule(name: string, bytes: Uint8Array): void;
  writes(command: string): boolean;
  Engine: new (modules: string[], notebook: Uint8Array) => Engine;
}

interface Engine {
  openBibles(modules: string[]): void;
  openStudy(modules: string[]): void;
  call(command: string, args: string, now: bigint): string;
  notebook(): Uint8Array;
}

/** A module file the build put beside the page, and the name the engine knows it by. */
interface ModuleFile {
  name: string;
  file: string;
  /** Its size as fetched, gzipped, in bytes. */
  size: number;
}

/** A translation's file, with what the interface lists it by. */
interface BibleFile extends ModuleFile {
  info: ModuleInfo;
}

/** What the build put beside the page (scripts/web.mjs): the engine's folder, and the modules. */
interface Files {
  engine: string;
  bibles: BibleFile[];
  /** A module of chapter guides says in which language. */
  study: (ModuleFile & { guides?: string })[];
}

/** Commands that need every translation or a study module, which come after the first translation. */
const STUDY = new Set([
  "verse_in_translations",
  "list_commentaries",
  "commentary_chapter",
  "commentary_outline",
  "commentary_verse",
  "cross_references",
  "theme_names",
  "theme",
  "chapter_themes",
  "lexicon_entries",
  "chapter_guide",
  "chapter_names",
  "names_in_text",
  "person_or_place",
  "places_on_map",
]);

// The folder Sinai on the web is served from (vite.config.ts), where its files are.
const base = new URL(import.meta.env.BASE_URL, self.location.origin);

/**
 * Sends one of sync's requests and waits for the answer, for the engine, which syncs start to
 * end as it does everything else. Only a worker may wait like this.
 */
function sinaiRequest(
  url: string,
  headers: string,
  body: string | undefined,
  method: string,
): string {
  const request = new XMLHttpRequest();
  request.open(method, url, false);
  request.timeout = 30_000;
  for (const [name, value] of JSON.parse(headers) as [string, string][]) {
    request.setRequestHeader(name, value);
  }
  if (body !== undefined) request.setRequestHeader("Content-Type", "application/json");
  try {
    request.send(body ?? null);
  } catch (error) {
    throw error instanceof DOMException && error.name === "TimeoutError"
      ? "the sync server took too long to answer"
      : "the sync server could not be reached";
  }
  return JSON.stringify({ status: request.status, body: request.responseText });
}
Object.assign(self, { sinaiRequest });

// Asked for each time: it is what names a new engine or module.
const files: Promise<Files> = fetch(new URL("files.json", base), { cache: "no-cache" }).then(
  (response) => response.json(),
);
const program: Promise<Built> = files.then(async ({ engine }) => {
  const built: Built = await import(/* @vite-ignore */ new URL(`${engine}bible_web.js`, base).href);
  await built.default();
  return built;
});

/** How long a download may stand still, in milliseconds, before it is begun again. */
const STILL = 10_000;

/** Fetches a module's file; `came` hears of each part. One that stops is begun again, twice. */
async function download(
  module: ModuleFile,
  came: (bytes: number) => void,
  again = 2,
): Promise<ArrayBuffer> {
  const { name, file, size } = module;
  const stop = new AbortController();
  let still = setTimeout(() => stop.abort(), STILL);
  let fetched = 0;
  try {
    const response = await fetch(new URL(file, base), { signal: stop.signal });
    if (!response.ok || response.body === null) throw `${name} could not be fetched.`;
    const counted = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(part, onward) {
        clearTimeout(still);
        still = setTimeout(() => stop.abort(), STILL);
        // Never past its size, which an unpacked module would go beyond.
        const step = Math.min(part.byteLength, size - fetched);
        fetched += step;
        came(step);
        onward.enqueue(part);
      },
    });
    return await new Response(response.body.pipeThrough(counted)).arrayBuffer();
  } catch (error) {
    if (again === 0) throw error;
    came(-fetched);
    return download(module, came, again - 1);
  } finally {
    clearTimeout(still);
  }
}

/** Fetches a module, gzipped, and hands it to the engine unpacked; `came` hears of each part. */
async function importModule(
  module: ModuleFile,
  came: (bytes: number) => void = () => {},
): Promise<void> {
  const whole = await download(module, came);
  // A server that sends a .gz file with Content-Encoding: gzip, as some do, has the browser
  // unpack it on the way: then it no longer starts as gzip does, and is used as it came.
  const head = new Uint8Array(whole, 0, Math.min(2, whole.byteLength));
  const packed = head[0] === 0x1f && head[1] === 0x8b;
  const unpacked = packed
    ? await new Response(
        new Blob([whole]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer()
    : whole;
  (await program).importModule(module.name, new Uint8Array(unpacked));
}

/** Fetches modules at the same time, and gives their names once all are in. */
async function importModules(modules: ModuleFile[]): Promise<string[]> {
  await Promise.all(modules.map((module) => importModule(module)));
  return modules.map((module) => module.name);
}

/** The browser's storage for the notebook: one record in IndexedDB. */
function storage(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("sinai", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const NOTEBOOK = "notes.sqlite";

function savedNotebook(files: IDBDatabase): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const request = files.transaction("files").objectStore("files").get(NOTEBOOK);
    request.onsuccess = () =>
      resolve(request.result instanceof Uint8Array ? request.result : new Uint8Array());
    request.onerror = () => reject(request.error);
  });
}

/** Saves the notebook. Saves run in the order they are asked for, so the last one stays. */
function saveNotebook(files: IDBDatabase, bytes: Uint8Array): Promise<void> {
  return new Promise((resolve, reject) => {
    const saving = files.transaction("files", "readwrite");
    saving.objectStore("files").put(bytes, NOTEBOOK);
    saving.oncomplete = () => resolve();
    saving.onerror = () => reject(saving.error);
  });
}

/** The translation a new reader starts in, as it is on a computer (`Library::open_files`). */
const FIRST = "kjv";
/** Says which translation the page reads first; only the first call counts. */
let choose: (id: string) => void = () => {};
const chosen = new Promise<string>((resolve) => {
  choose = resolve;
});

/**
 * Opens the engine with the translation being read and the guides in its language, so the reader
 * waits for those alone and no guide comes in late above the text. The other translations come
 * in behind them, and the study modules last.
 */
async function start() {
  const { bibles, study } = await files;
  const id = await chosen;
  const first = bibles.find(({ info }) => info.id === id) ?? bibles[0];
  if (first === undefined) throw "No Bible module was found.";
  const guide = study.find(({ guides }) => guides === first.info.language);
  const kept = await storage();
  let fetched = 0;
  const total = first.size + (guide?.size ?? 0);
  const came = (bytes: number) => {
    fetched += bytes;
    self.postMessage({ fetched, total } satisfies Answer);
  };
  const [notebook] = await Promise.all([
    savedNotebook(kept),
    importModule(first, came),
    guide && importModule(guide, came),
  ]);
  const built = await program;
  const engine = new built.Engine([first.name], notebook);
  if (guide !== undefined) engine.openStudy([guide.name]);
  const others = importModules(bibles.filter((bible) => bible !== first)).then((names) =>
    engine.openBibles(names),
  );
  const studied = others
    .catch(() => {})
    .then(() => importModules(study.filter((module) => module !== guide)))
    .then(() => engine.openStudy(study.map(({ name }) => name)));
  return {
    built,
    engine,
    files: kept,
    first: first.info.id,
    guides: guide?.guides,
    others,
    study: studied,
  };
}

const started = start();
started
  .then(({ others, study }) => Promise.all([others, study]))
  .then(() => self.postMessage({ ready: true } satisfies Answer))
  .catch(() => {});

async function answer({ command, args }: Question): Promise<{ value: unknown; wrote: boolean }> {
  if (command === "list_modules") {
    return { value: (await files).bibles.map(({ info }) => info), wrote: false };
  }
  /** The translation the command is for, when it names one. */
  const named = command === "use_module" ? args.id : args.module;
  if (command === "module_info") choose(FIRST);
  else if (typeof named === "string") choose(named);
  const { built, engine, files: kept, first, guides, others, study } = await started;
  const guided = command === "chapter_guide" && args.language === guides;
  if (STUDY.has(command) && !guided) await study;
  if (typeof named === "string" && named !== first) await others;
  const value: unknown = JSON.parse(engine.call(command, JSON.stringify(args), BigInt(Date.now())));
  const wrote = built.writes(command);
  if (wrote) await saveNotebook(kept, engine.notebook());
  return { value, wrote };
}

self.onmessage = ({ data }: MessageEvent<Question>) => {
  answer(data).then(
    ({ value, wrote }) =>
      self.postMessage({ id: data.id, ok: true, value, wrote } satisfies Answer),
    (error: unknown) =>
      self.postMessage({ id: data.id, ok: false, error: String(error) } satisfies Answer),
  );
};
