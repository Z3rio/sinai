import { create } from "zustand";
import { errorMessage, getChapter, listBooks, moduleInfo } from "./api";
import type { Book, BookGroup, Chapter, Location, ModuleInfo } from "./types";

export const START: Location = { book: "JHN", chapter: 1 };

type Library =
  | { status: "loading" }
  | { status: "ready"; info: ModuleInfo; books: Book[] }
  | { status: "error"; message: string };

type Reading =
  | { status: "loading"; location: Location }
  | { status: "ready"; location: Location; chapter: Chapter }
  | { status: "error"; location: Location; message: string };

interface ReaderState {
  library: Library;
  reading: Reading;
  /** The book whose chapter grid is open in the sidebar, if any. */
  openBook: string | null;
  collapsedGroups: Record<BookGroup, boolean>;
  start: () => Promise<void>;
  goTo: (location: Location) => Promise<void>;
  toggleBook: (code: string) => void;
  toggleGroup: (group: BookGroup) => void;
}

export const initialState = {
  library: { status: "loading" },
  reading: { status: "loading", location: START },
  openBook: START.book,
  collapsedGroups: { old_testament: false, new_testament: false, deuterocanon: true },
} satisfies Partial<ReaderState>;

// Only the most recent chapter request may update the screen, so quick clicks cannot leave an
// older chapter showing under a newer title.
let latestRequest = 0;

export const useReader = create<ReaderState>()((set, get) => ({
  ...initialState,

  async start() {
    set({ library: { status: "loading" } });
    try {
      const [info, books] = await Promise.all([moduleInfo(), listBooks()]);
      set({ library: { status: "ready", info, books } });
    } catch (error) {
      set({ library: { status: "error", message: errorMessage(error) } });
      return;
    }
    await get().goTo(get().reading.location);
  },

  async goTo(location) {
    const request = ++latestRequest;
    set((state) => {
      const { library } = state;
      const group =
        library.status === "ready"
          ? library.books.find((book) => book.code === location.book)?.group
          : undefined;
      return {
        reading: { status: "loading", location },
        openBook: location.book,
        // The sidebar should always be able to show where the reader is.
        collapsedGroups:
          group === undefined
            ? state.collapsedGroups
            : { ...state.collapsedGroups, [group]: false },
      };
    });
    try {
      const chapter = await getChapter(location.book, location.chapter);
      if (request === latestRequest) {
        set({ reading: { status: "ready", location, chapter } });
      }
    } catch (error) {
      if (request === latestRequest) {
        set({ reading: { status: "error", location, message: errorMessage(error) } });
      }
    }
  },

  toggleBook(code) {
    set((state) => ({ openBook: state.openBook === code ? null : code }));
  },

  toggleGroup(group) {
    set((state) => ({
      collapsedGroups: { ...state.collapsedGroups, [group]: !state.collapsedGroups[group] },
    }));
  },
}));
