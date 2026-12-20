import { create } from "zustand";
import {
  addBible,
  chooseModule,
  errorMessage,
  getChapter,
  listBooks,
  listModules,
  moduleInfo,
  removeBible,
  search,
} from "./api";
import { isCompact } from "./compact";
import { changePage } from "./motion";
import { recall, remember } from "./remember";
import { type SectionId, sectionOf } from "./sections";
import type { Book, Chapter, Location, ModuleInfo, Place, SearchResults } from "./types";

export const START: Location = { book: "JHN", chapter: 1 };

type Library =
  | { status: "loading" }
  | { status: "ready"; info: ModuleInfo; books: Book[]; modules: ModuleInfo[] }
  | { status: "error"; message: string };

type Reading =
  | { status: "loading"; location: Location }
  | { status: "ready"; location: Location; chapter: Chapter }
  | { status: "error"; location: Location; message: string };

/** What the main pane shows: the home screen, a book's own page, or the text being read. */
export type Page = { kind: "home" } | { kind: "book"; book: string } | { kind: "text" };

/** Verses to bring into view and mark, in the chapter being read. */
export interface Focus extends Location {
  from: number;
  to: number;
  /** Different for every jump, so jumping to the same verse twice still shows it again. */
  key: number;
}

export interface Search {
  query: string;
  status: "idle" | "loading" | "ready" | "error";
  /** The latest results. Kept while a new search runs, so the list does not blink. */
  results: SearchResults | null;
  message?: string;
  /** More verses of the same search are on their way. */
  loadingMore: boolean;
  /** Changes when a search is started from outside the search field, which then takes it up. */
  key: number;
}

/** How many found verses are fetched at a time. */
export const SEARCH_PAGE = 200;

interface ReaderState {
  library: Library;
  page: Page;
  reading: Reading;
  focus: Focus | null;
  /** The book whose chapter grid is open in the sidebar, if any. */
  openBook: string | null;
  collapsedSections: Partial<Record<SectionId, boolean>>;
  sidebarOpen: boolean;
  /** What the sidebar shows: the list of books, or search results. */
  sidebarView: "books" | "search";
  paletteOpen: boolean;
  search: Search;
  start: () => Promise<void>;
  /** Switches to another translation, staying at the same place where it has that place. */
  chooseTranslation: (id: string) => Promise<void>;
  /**
   * Adds a Bible from the file at `path` and switches to it. Rejects with a plain message when
   * the file cannot be added; the library is left as it was.
   */
  addTranslation: (path: string) => Promise<void>;
  /** Removes a Bible the reader added, switching to another first if it is being read. */
  removeTranslation: (id: string) => Promise<void>;
  /**
   * Opens a chapter. With a verse, also brings it into view, without reloading if it is open.
   * With `show` false the chapter is made ready behind the page being shown, which stays.
   */
  goTo: (place: Place, show?: boolean) => Promise<void>;
  showHome: () => void;
  /** Shows a book's own page, with its chapter grid open in the sidebar. */
  showBook: (code: string) => void;
  /** Shows the search in the sidebar, searching for `query` if one is given. */
  openSearch: (query?: string) => void;
  closeSearch: () => void;
  runSearch: (query: string) => Promise<void>;
  moreResults: () => Promise<void>;
  toggleBook: (code: string) => void;
  toggleSection: (section: SectionId) => void;
  toggleSidebar: () => void;
  setPaletteOpen: (open: boolean) => void;
}

export const initialState = {
  library: { status: "loading" },
  page: { kind: "home" },
  reading: { status: "loading", location: START },
  focus: null,
  openBook: START.book,
  collapsedSections: { apocrypha: true },
  // On a phone the books are a drawer over the page, closed until asked for.
  sidebarOpen: !isCompact(),
  sidebarView: "books",
  paletteOpen: false,
  search: { query: "", status: "idle", results: null, loadingMore: false, key: 0 },
} satisfies Partial<ReaderState>;

// Only the most recent chapter request may update the screen, so quick clicks cannot leave an
// older chapter showing under a newer title.
let latestRequest = 0;
// The same for searches: a slow search must not overwrite the results of a newer one.
let latestSearch = 0;
let jumps = 0;

/**
 * Runs `update`, which changes what the pane shows. When it shows another page or chapter
 * (`leaving`), the old one fades into the new; see `changePage`.
 */
function turn(leaving: boolean, update: () => void): Promise<void> | undefined {
  if (leaving) return changePage(update);
  update();
  return undefined;
}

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
      const modules = await listModules();
      let info = await moduleInfo();
      const wanted = recall<string>("translation");
      if (wanted !== null && wanted !== info.id && modules.some((module) => module.id === wanted)) {
        info = await chooseModule(wanted);
      }
      books = await listBooks();
      set({ library: { status: "ready", info, books, modules } });
    } catch (error) {
      set({ library: { status: "error", message: errorMessage(error) } });
      return;
    }
    // The app opens on the home screen, with the place the reader stopped ready behind it.
    await get().goTo(lastPlace(books) ?? get().reading.location, get().page.kind === "text");
  },

  async chooseTranslation(id) {
    const { library } = get();
    if (library.status !== "ready" || library.info.id === id) return;
    let books: Book[];
    try {
      const info = await chooseModule(id);
      books = await listBooks();
      set({ library: { ...library, info, books } });
      remember("translation", id);
    } catch (error) {
      set({ library: { status: "error", message: errorMessage(error) } });
      return;
    }
    // Stay at the same place. A translation without this chapter opens the book's first
    // chapter, and one without the book opens its own first book.
    const here = get().reading.location;
    const book = books.find((candidate) => candidate.code === here.book) ?? books[0];
    if (book === undefined) return;
    const chapter = book.chapters.includes(here.chapter) ? here.chapter : book.chapters[0];
    if (chapter === undefined) return;
    const { page } = get();
    if (page.kind === "book" && !books.some((candidate) => candidate.code === page.book)) {
      set({ page: { kind: "home" } });
    }
    await get().goTo({ book: book.code, chapter }, get().page.kind === "text");
    const { sidebarView, search: current } = get();
    if (sidebarView === "search" && current.query.trim() !== "") {
      await get().runSearch(current.query);
    }
  },

  async addTranslation(path) {
    const added = await addBible(path);
    const modules = await listModules();
    const { library } = get();
    if (library.status !== "ready") return;
    set({ library: { ...library, modules } });
    await get().chooseTranslation(added.id);
  },

  async removeTranslation(id) {
    const { library } = get();
    if (library.status !== "ready") return;
    if (library.info.id === id) {
      const other = library.modules.find((module) => module.id !== id);
      if (other === undefined) return;
      await get().chooseTranslation(other.id);
    }
    await removeBible(id);
    const modules = await listModules();
    const now = get().library;
    if (now.status === "ready") set({ library: { ...now, modules } });
  },

  async goTo(place, show = true) {
    const location: Location = { book: place.book, chapter: place.chapter };
    const focus: Focus | null =
      place.verse === undefined
        ? null
        : { ...location, from: place.verse, to: place.to ?? place.verse, key: ++jumps };
    const { reading, page } = get();
    const here =
      reading.location.book === location.book && reading.location.chapter === location.chapter;
    // A verse in the chapter already open is only brought into view.
    const open = focus !== null && reading.status === "ready" && here;
    const request = open ? latestRequest : ++latestRequest;

    const update = () => {
      if (show && get().page.kind !== "text") set({ page: { kind: "text" } });
      // On a phone the drawer gets out of the way of the place it opened.
      if (show && isCompact()) set({ sidebarOpen: false });
      if (open) {
        set({ focus });
        return;
      }
      set((state) => {
        const { library } = state;
        const book =
          library.status === "ready"
            ? library.books.find((candidate) => candidate.code === location.book)
            : undefined;
        return {
          reading: { status: "loading", location },
          focus,
          openBook: location.book,
          // The sidebar should always be able to show where the reader is.
          collapsedSections:
            book === undefined
              ? state.collapsedSections
              : { ...state.collapsedSections, [sectionOf(book).id]: false },
        };
      });
    };
    // Another page, or another chapter, fades in; a verse in the same chapter is glided to.
    const pending = turn(show && (page.kind !== "text" || !here), update);
    if (pending !== undefined) await pending;
    if (open) return;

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

  showHome() {
    void turn(get().page.kind !== "home", () =>
      set({ page: { kind: "home" }, ...(isCompact() ? { sidebarOpen: false } : {}) }),
    );
  },

  showBook(code) {
    const { page } = get();
    void turn(page.kind !== "book" || page.book !== code, () =>
      set((state) => {
        const { library } = state;
        const book =
          library.status === "ready"
            ? library.books.find((candidate) => candidate.code === code)
            : undefined;
        return {
          page: { kind: "book", book: code },
          openBook: code,
          ...(isCompact() ? { sidebarOpen: false } : {}),
          collapsedSections:
            book === undefined
              ? state.collapsedSections
              : { ...state.collapsedSections, [sectionOf(book).id]: false },
        };
      }),
    );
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

  openSearch(query) {
    set((state) => ({
      sidebarOpen: true,
      sidebarView: "search",
      search: { ...state.search, key: state.search.key + 1 },
    }));
    if (query !== undefined) void get().runSearch(query);
  },

  closeSearch() {
    latestSearch++;
    set((state) => ({
      sidebarView: "books",
      search: { ...initialState.search, key: state.search.key },
    }));
  },

  async runSearch(query) {
    const request = ++latestSearch;
    if (query.trim() === "") {
      set((state) => ({ search: { ...initialState.search, key: state.search.key } }));
      return;
    }
    set((state) => ({
      search: { ...state.search, query, status: "loading", loadingMore: false },
    }));
    try {
      const results = await search(query, 0, SEARCH_PAGE);
      if (request === latestSearch) {
        set((state) => ({ search: { ...state.search, status: "ready", results } }));
      }
    } catch (error) {
      if (request === latestSearch) {
        set((state) => ({
          search: {
            ...state.search,
            status: "error",
            results: null,
            message: errorMessage(error),
          },
        }));
      }
    }
  },

  async moreResults() {
    const { search: now } = get();
    const shown = now.results?.verses.length ?? 0;
    if (now.status !== "ready" || now.loadingMore || now.results === null) return;
    if (shown >= now.results.total) return;
    const request = latestSearch;
    set({ search: { ...now, loadingMore: true } });
    try {
      const page = await search(now.query, shown, SEARCH_PAGE);
      if (request === latestSearch) {
        set((state) => ({
          search: {
            ...state.search,
            loadingMore: false,
            results:
              state.search.results === null
                ? page
                : { ...page, verses: [...state.search.results.verses, ...page.verses] },
          },
        }));
      }
    } catch (error) {
      if (request === latestSearch) {
        set((state) => ({
          search: { ...state.search, loadingMore: false, message: errorMessage(error) },
        }));
      }
    }
  },
}));
