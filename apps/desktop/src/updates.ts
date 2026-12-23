import { create } from "zustand";
import * as api from "./api";
import { recall, remember } from "./remember";
import type { AvailableUpdate } from "./types";

/** On its own, Sinai looks for a new version at most this often. */
export const CHECK_EVERY = 24 * 60 * 60 * 1000;

interface UpdatesState {
  /** Whether this copy updates itself: a release on a computer, not a phone or a build by hand. */
  here: boolean;
  /** Whether Sinai looks for a new version when it starts. */
  auto: boolean;
  available: AvailableUpdate | null;
  checking: boolean;
  installing: boolean;
  /** What the last check or install the reader asked for came to. */
  message: string | null;
  setAuto: (auto: boolean) => void;
  /** Looks for a new version; a quiet check says nothing when there is none or it fails. */
  check: (quiet?: boolean) => Promise<void>;
  install: () => Promise<void>;
}

export const updatesInitialState = {
  here: false,
  auto: true,
  available: null,
  checking: false,
  installing: false,
  message: null,
} satisfies Partial<UpdatesState>;

export const useUpdates = create<UpdatesState>()((set) => ({
  ...updatesInitialState,
  auto: recall<boolean>("update-check") ?? true,

  setAuto(auto) {
    remember("update-check", auto);
    set({ auto });
  },

  async check(quiet = false) {
    set({ checking: true, message: null });
    try {
      const available = await api.checkUpdate();
      remember("update-checked", Date.now());
      set({ available, message: available === null && !quiet ? "Sinai is up to date." : null });
    } catch (error) {
      if (!quiet) set({ message: api.errorMessage(error) });
    } finally {
      set({ checking: false });
    }
  },

  async install() {
    set({ installing: true, message: null });
    try {
      await api.installUpdate();
    } catch (error) {
      set({ installing: false, message: api.errorMessage(error) });
    }
  },
}));

/**
 * At the start and every hour after: whether this copy updates itself, and, if the reader lets it,
 * a quiet look for a new version once a day; one that failed is tried again. It sends nothing about
 * the reader.
 */
export async function lookForUpdates(now = Date.now()): Promise<void> {
  const here = await api.updatesHere().catch(() => false);
  useUpdates.setState({ here });
  const { auto, check } = useUpdates.getState();
  if (here && auto && now - (recall<number>("update-checked") ?? 0) >= CHECK_EVERY) {
    await check(true);
  }
}
