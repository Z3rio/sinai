// Sinai on the web: the interface's commands go to the engine (crates/web) in a worker instead
// of to Tauri. The web build puts this module in place of `@tauri-apps/api/core`.

import type { Answer, Fetching, Question } from "./engine.worker";

/** Commands only a computer or phone answers, as the browser answers them. */
const HERE: Record<string, unknown> = {
  // A web page is always the latest version.
  updates_here: false,
  natural_voices: [],
  place_maximise_button: null,
};

const engine = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
const waiting = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (error: string) => void }
>();
let next = 0;
let keeping = false;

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
