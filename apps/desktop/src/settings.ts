import { create } from "zustand";

export type SettingsPage = "reading" | "look" | "today" | "bibles" | "aloud" | "sync" | "about";

interface SettingsState {
  open: boolean;
  /** The page shown; null for the first, or on a phone for the list of them. */
  page: SettingsPage | null;
  show: (page?: SettingsPage | null) => void;
  close: () => void;
}

/** The settings: one window for everything the reader can choose, a page for each part. */
export const useSettings = create<SettingsState>()((set) => ({
  open: false,
  page: null,
  show: (page = null) => set({ open: true, page }),
  close: () => set({ open: false }),
}));
