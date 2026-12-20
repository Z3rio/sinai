import { create } from "zustand";
import { errorMessage, getChapter, listBooks, moduleInfo } from "./api";
import { recall, remember } from "./remember";
import { type SectionId, sectionOf } from "./sections";
import type { Book, Chapter, Location, ModuleInfo } from "./types";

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
  collapsedSections: Partial<Record<SectionId, boolean>>;
  sidebarOpen: boolean;
  paletteOpen: boolean;
  start: () => Promise<void>;
  goTo: (location: Location) => Promise<void>;
  toggleBook: (code: string) => void;
  toggleSection: (section: SectionId) => void;
  toggleSidebar: () => void;
  setPaletteOpen: (open: boolean) => void;
}

export const initialState = {
  library: { status: "loading" },
  reading: { status: "loading", location: START },
  openBook: START.book,
  collapsedSections: { apocrypha: true },
  sidebarOpen: true,
  paletteOpen: false,
} satisfies Partial<ReaderState>;

// Only the most recent chapter request may update the screen, so quick clicks cannot leave an
// older chapter showing under a newer title.
let latestRequest = 0;

/** The place the reader stopped last time, if this module still has it. */
function lastPlace(books: readonly Book[]): Location | null {
  const saved = recall<Location>("location");
  if (saved === null || typeof saved.book !== "string" || typeof saved.chapter !== "number") {
    return null;
  }
  const book = books.find((candidate) => candidate.code === saved.book);
  return book?.chapters.includes(saved.chapter) ? saved : null;
}

export const useReader = create<ReaderState>()((set, get) => ({
  ...initialState,

  async start() {
    set({ library: { status: "loading" } });
    let books: Book[];
    try {
      const [info, listed] = await Promise.all([moduleInfo(), listBooks()]);
      books = listed;
      set({ library: { status: "ready", info, books } });
    } catch (error) {
      set({ library: { status: "error", message: errorMessage(error) } });
      return;
    }
    await get().goTo(lastPlace(books) ?? get().reading.location);
  },

  async goTo(location) {
    const request = ++latestRequest;
    set((state) => {
      const { library } = state;
      const book =
        library.status === "ready"
          ? library.books.find((candidate) => candidate.code === location.book)
          : undefined;
      return {
        reading: { status: "loading", location },
        openBook: location.book,
        // The sidebar should always be able to show where the reader is.
        collapsedSections:
          book === undefined
            ? state.collapsedSections
            : { ...state.collapsedSections, [sectionOf(book).id]: false },
      };
    });
    try {
      const chapter = await getChapter(location.book, location.chapter);
      if (request === latestRequest) {
        set({ reading: { status: "ready", location, chapter } });
        remember("location", location);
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

  toggleSection(section) {
    set((state) => ({
      collapsedSections: {
        ...state.collapsedSections,
        [section]: !state.collapsedSections[section],
      },
    }));
  },

  toggleSidebar() {
    set((state) => ({ sidebarOpen: !state.sidebarOpen }));
  },

  setPaletteOpen(open) {
    set({ paletteOpen: open });
  },
}));
