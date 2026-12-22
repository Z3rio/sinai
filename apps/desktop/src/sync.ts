import { create } from "zustand";
import * as api from "./api";
import { onNotebookWrite, useNotes } from "./notes";
import type { SyncReport, SyncStatus } from "./types";
import { tellOtherWindows } from "./windows";

interface SyncState {
  /** How sync stands; null until it has been asked. */
  status: SyncStatus | null;
  running: boolean;
  /** Why the last sync failed, if it did. */
  problem: string | null;
  load: () => Promise<void>;
  /** Starts syncing with a server. Returns why it could not, or null. */
  start: (server: string, key: string | null) => Promise<string | null>;
  stop: () => Promise<void>;
  /** Deletes what the server keeps, and stops. Returns why it could not, or null. */
  deleteSynced: () => Promise<string | null>;
  /** Syncs now, or right after the sync that is running. */
  syncNow: () => Promise<SyncReport | null>;
}

export const syncInitialState = {
  status: null,
  running: false,
  problem: null,
} satisfies Partial<SyncState>;

/** After a change, sync waits this long for more changes before it sends them. */
export const SYNC_PAUSE = 3000;
/** How often sync runs while the app is open. */
const SYNC_EVERY = 5 * 60 * 1000;
/** Coming back to the window syncs, unless the last sync was this recent. */
const FOCUS_GAP = 60 * 1000;

let current: Promise<SyncReport | null> | null = null;
let again = false;

export const useSync = create<SyncState>()((set, get) => ({
  ...syncInitialState,

  async load() {
    try {
      set({ status: await api.syncStatus() });
    } catch (error) {
      set({ problem: api.errorMessage(error) });
    }
  },

  async start(server, key) {
    try {
      const status = await api.startSync(server, key);
      set({ status, problem: null });
      void get().syncNow();
      return null;
    } catch (error) {
      return api.errorMessage(error);
    }
  },

  async stop() {
    try {
      set({ status: await api.stopSync(), problem: null });
    } catch (error) {
      set({ problem: api.errorMessage(error) });
    }
  },

  async deleteSynced() {
    try {
      set({ status: await api.deleteSynced(), problem: null });
      return null;
    } catch (error) {
      return api.errorMessage(error);
    }
  },

  syncNow() {
    if (get().status?.server == null) return Promise.resolve(null);
    if (current !== null) {
      again = true;
      return current;
    }
    current = (async () => {
      set({ running: true });
      let report: SyncReport | null = null;
      try {
        const synced = await api.syncNow();
        report = synced.report;
        set({ status: synced.status, problem: null });
        if (report.changed > 0) {
          await useNotes.getState().reload();
          tellOtherWindows();
        }
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      } finally {
        set({ running: false });
        current = null;
      }
      if (again) {
        again = false;
        void get().syncNow();
      }
      return report;
    })();
    return current;
  },
}));

/**
 * Keeps the notebook in sync while the app is open: at the start, a moment after each change,
 * every few minutes, and on coming back to the window. Returns how to stop.
 */
export function keepInSync(): () => void {
  const { load, syncNow } = useSync.getState();
  void load().then(() => syncNow());

  let pause: number | undefined;
  const stopListening = onNotebookWrite(() => {
    window.clearTimeout(pause);
    pause = window.setTimeout(() => void useSync.getState().syncNow(), SYNC_PAUSE);
  });
  const every = window.setInterval(() => void useSync.getState().syncNow(), SYNC_EVERY);
  const onFocus = () => {
    const last = useSync.getState().status?.last ?? 0;
    if (Date.now() - last > FOCUS_GAP) void useSync.getState().syncNow();
  };
  window.addEventListener("focus", onFocus);

  return () => {
    stopListening();
    window.clearTimeout(pause);
    window.clearInterval(every);
    window.removeEventListener("focus", onFocus);
  };
}
