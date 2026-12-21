// Sinai on the web: runs the engine (crates/web, built by scripts/web.mjs into web-files) in a
// worker, away from the page. It fetches the modules, the translations first so reading can
// start, and answers the interface's commands (core.ts). The reader's notebook is kept in the
// browser's own storage and saved after every command that writes it.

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

/** How much of the translations has come in, while it does: the reader waits for them. */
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

/** What the build put beside the page (scripts/web.mjs): the engine's folder, and the modules. */
interface Files {
  engine: string;
  bibles: ModuleFile[];
  study: ModuleFile[];
}

/** Commands that need a study module, which come after the translations. */
const STUDY = new Set([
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

// The page's folder. Built, the page may be served from any address, and the worker sits in
// its assets folder; the development server serves both from the top.
const base = import.meta.env.DEV
  ? new URL("/", self.location.origin)
  : new URL("../", self.location.href);

/**
 * Sends one of sync's requests and waits for the answer, for the engine, which syncs start to
 * end as it does everything else. Only a worker may wait like this.
 */
function sinaiRequest(url: string, headers: string, body?: string): string {
  const request = new XMLHttpRequest();
  request.open(body === undefined ? "GET" : "POST", url, false);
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

/** Fetches a module, gzipped, and hands it to the engine unpacked; `came` hears of each part. */
async function importModule(
  built: Built,
  { name, file, size }: ModuleFile,
  came: (bytes: number) => void = () => {},
): Promise<void> {
  const response = await fetch(new URL(file, base));
  if (!response.ok || response.body === null) throw `${name} could not be fetched.`;
  let fetched = 0;
  const counted = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(part, onward) {
      // Never past its size, which an unpacked module would go beyond.
      const step = Math.min(part.byteLength, size - fetched);
      fetched += step;
      came(step);
      onward.enqueue(part);
    },
  });
  const whole = await new Response(response.body.pipeThrough(counted)).arrayBuffer();
  // A server that sends a .gz file with Content-Encoding: gzip, as some do, has the browser
  // unpack it on the way: then it no longer starts as gzip does, and is used as it came.
  const head = new Uint8Array(whole, 0, Math.min(2, whole.byteLength));
  const packed = head[0] === 0x1f && head[1] === 0x8b;
  const unpacked = packed
    ? await new Response(
        new Blob([whole]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer()
    : whole;
  built.importModule(name, new Uint8Array(unpacked));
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

async function start() {
  // Asked for each time: it is what names a new engine or module.
  const files: Files = await (
    await fetch(new URL("files.json", base), { cache: "no-cache" })
  ).json();
  const built: Built = await import(
    /* @vite-ignore */ new URL(`${files.engine}bible_web.js`, base).href
  );
  await built.default();
  const kept = await storage();
  const total = files.bibles.reduce((sum, module) => sum + module.size, 0);
  let fetched = 0;
  const came = (bytes: number) => {
    fetched += bytes;
    self.postMessage({ fetched, total } satisfies Answer);
  };
  const [notebook] = await Promise.all([
    savedNotebook(kept),
    ...files.bibles.map((module) => importModule(built, module, came)),
  ]);
  const names = (modules: ModuleFile[]) => modules.map((module) => module.name);
  const engine = new built.Engine(names(files.bibles), notebook ?? new Uint8Array());
  const study = Promise.all(files.study.map((module) => importModule(built, module))).then(() =>
    engine.openStudy(names(files.study)),
  );
  return { built, engine, files: kept, study };
}

const started = start();
started
  .then(({ study }) => study)
  .then(() => self.postMessage({ ready: true } satisfies Answer))
  .catch(() => {});

async function answer({ command, args }: Question): Promise<{ value: unknown; wrote: boolean }> {
  const { built, engine, files, study } = await started;
  if (STUDY.has(command)) await study;
  const value: unknown = JSON.parse(engine.call(command, JSON.stringify(args), BigInt(Date.now())));
  const wrote = built.writes(command);
  if (wrote) await saveNotebook(files, engine.notebook());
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
