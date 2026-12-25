// Sinai on the web: the interface's commands go to the engine (crates/web) in a worker instead
// of to Tauri. The web build puts this module in place of `@tauri-apps/api/core`.

import type { Answer, Fetching, Question } from "./engine.worker";

/** Commands only a computer or phone answers, as the browser answers them. */
const HERE: Record<string, unknown> = {
  // A web page is always the latest version.
  updates_here: false,
  natural_voices: [],
  // Without those voices a browser shows no films, so it has none to fetch.
  kept_films: [],
  place_maximise_button: null,
};

const engine = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
const waiting = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (error: string) => void }
>();
let next = 0;
let keeping = false;

/** A question's arguments, alike however they are ordered. */
const asSaid = (args: Record<string, unknown>) => JSON.stringify(Object.entries(args).sort());

/**
 * The page comes with the answers to what the app asks first (crates/cli/src/pages.rs), so it
 * opens at once, while the engine and its modules are still being fetched.
 */
const answers = new Map<string, unknown>(
  (
    JSON.parse(document.getElementById("answers")?.textContent ?? "[]") as [
      command: string,
      args: Record<string, unknown>,
      answer: unknown,
    ][]
  ).map(([command, args, answer]) => [`${command} ${asSaid(args)}`, answer]),
);
/** The engine must hear these all the same: they say which translation it opens with. */
const HEARD = new Set(["use_module", "module_info"]);

engine.onmessage = ({ data }: MessageEvent<Answer>) => {
  // Every module is in: the service worker keeps them, from what the browser has just fetched.
  if ("fetched" in data) {
    window.dispatchEvent(new CustomEvent<Fetching>("sinai-fetching", { detail: data }));
    return;
  }
  if ("ready" in data) {
    if (import.meta.env.PROD) {
      void navigator.serviceWorker
        ?.register(`${import.meta.env.BASE_URL}service-worker.js`)
        .catch(() => {});
    }
    return;
  }
  const asked = waiting.get(data.id);
  waiting.delete(data.id);
  if (data.ok) asked?.resolve(data.value);
  else asked?.reject(data.error);
  // The reader has written something: ask that the browser not clear it to make room. Only then,
  // so someone only reading is never asked.
  if (data.ok && data.wrote && !keeping) {
    keeping = true;
    void navigator.storage?.persist().catch(() => {});
  }
};

export function invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  if (command in HERE) return Promise.resolve(HERE[command] as T);
  const answer = answers.get(`${command} ${asSaid(args)}`);
  if (answer !== undefined) {
    if (HEARD.has(command)) void ask(command, args).catch(() => {});
    return Promise.resolve(answer as T);
  }
  return ask<T>(command, args);
}

function ask<T>(command: string, args: Record<string, unknown>): Promise<T> {
  const id = next++;
  return new Promise<T>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (value: unknown) => void, reject });
    engine.postMessage({ id, command, args } satisfies Question);
  });
}

/** Tauri's channel, which brings the progress of a download of a natural voice: none here. */
export class Channel<T> {
  onmessage: (message: T) => void = () => {};
}
