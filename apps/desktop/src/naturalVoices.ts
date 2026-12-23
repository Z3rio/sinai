// Natural voices: Sinai's own voices, which it downloads once, by itself, and which then read on
// the device without the network. Rust fetches and checks the files (`src-tauri/src/voices`); this
// keeps the list and the progress of downloads.

import { create } from "zustand";
import {
  cancelVoiceDownload,
  downloadVoice,
  errorMessage,
  naturalVoices,
  removeVoice,
} from "./api";
import { recall, remember } from "./remember";
import type { NaturalVoice } from "./types";

/** A natural voice's id as the voice choice stores it, beside the system's voice URIs. */
export const NATURAL = "sinai:";
export const naturalUri = (id: string) => `${NATURAL}${id}`;

/** The language without its region: `sv` of `sv-SE`. */
const primary = (lang: string) => lang.replace(/_/g, "-").toLowerCase().split("-")[0] ?? "";

/** The natural voice this build offers for `language`, downloaded or not. */
export function offeredFor(packs: readonly NaturalVoice[], language: string): NaturalVoice | null {
  return packs.find((pack) => pack.usable && primary(pack.language) === primary(language)) ?? null;
}

/** The natural voice on this device for `language`, ready to read. */
export function installedFor(
  packs: readonly NaturalVoice[],
  language: string,
): NaturalVoice | null {
  const pack = offeredFor(packs, language);
  return pack?.installed ? pack : null;
}

/** `about 65 MB`. */
export function downloadSize(bytes: number): string {
  return `about ${Math.max(1, Math.round(bytes / 1_000_000))} MB`;
}

interface NaturalState {
  packs: NaturalVoice[];
  /** How far each download under way has come, from 0 to 1. */
  progress: Record<string, number>;
  /** Why the last download of a voice failed. */
  problems: Record<string, string>;
  /** Asks the app which voices there are. */
  load: () => Promise<void>;
  /** Downloads a voice. True once it is on the device. */
  download: (id: string) => Promise<boolean>;
  cancel: (id: string) => void;
  remove: (id: string) => Promise<void>;
}

const without = <T>(record: Record<string, T>, key: string) => {
  const { [key]: _gone, ...rest } = record;
  return rest;
};

export const useNaturalVoices = create<NaturalState>()((set, get) => ({
  packs: [],
  progress: {},
  problems: {},

  async load() {
    try {
      const packs = await naturalVoices();
      set({ packs: Array.isArray(packs) ? packs : [] });
    } catch {
      // Without the list, the system's voices read as before.
      set({ packs: [] });
    }
  },

  async download(id) {
    if (id in get().progress) return false;
    remember("voices-wanted", true);
    set((state) => ({
      progress: { ...state.progress, [id]: 0 },
      problems: without(state.problems, id),
    }));
    try {
      const packs = await downloadVoice(id, ({ received, total }) => {
        if (!(id in get().progress)) return;
        set((state) => ({
          progress: { ...state.progress, [id]: total > 0 ? Math.min(1, received / total) : 0 },
        }));
      });
      set((state) => ({ packs, progress: without(state.progress, id) }));
      return packs.some((pack) => pack.id === id && pack.installed);
    } catch (error) {
      const cancelled = get().progress[id] === undefined;
      set((state) => ({
        progress: without(state.progress, id),
        problems: cancelled ? state.problems : { ...state.problems, [id]: errorMessage(error) },
      }));
      return false;
    }
  },

  cancel(id) {
    // Forgotten at once, so the card stops showing progress; the download then ends with an
    // error that is not shown.
    set((state) => ({ progress: without(state.progress, id) }));
    remember("voices-wanted", false);
    void cancelVoiceDownload(id).catch(() => {});
  },

  async remove(id) {
    remember("voices-wanted", false);
    try {
      set({ packs: await removeVoice(id) });
    } catch (error) {
      set((state) => ({ problems: { ...state.problems, [id]: errorMessage(error) } }));
    }
  },
}));

/** On its own, Sinai tries to download its voices at most this often. */
export const TRY_EVERY = 24 * 60 * 60 * 1000;

/**
 * At the start: downloads the natural voices, unless the reader has cancelled or removed them. It
 * waits while the device is offline or says it is on mobile data; an iPhone does not say.
 */
export async function fetchVoices(now = Date.now()): Promise<void> {
  await useNaturalVoices.getState().load();
  const { packs, download } = useNaturalVoices.getState();
  const missing = packs.filter((pack) => pack.usable && !pack.installed && !pack.downloading);
  const { connection } = navigator as { connection?: { type?: string; saveData?: boolean } };
  if (missing.length === 0 || recall<boolean>("voices-wanted") === false) return;
  if (!navigator.onLine || connection?.type === "cellular" || connection?.saveData) return;
  if (now - (recall<number>("voices-tried") ?? 0) < TRY_EVERY) return;
  remember("voices-tried", now);
  for (const pack of missing) await download(pack.id);
}

/** For tests: forgets every voice. */
export function resetNaturalVoices(packs: NaturalVoice[] = []): void {
  useNaturalVoices.setState({ packs, progress: {}, problems: {} });
}
