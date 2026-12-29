import { create } from "zustand";
import { asked, askedPlace, placeAsked } from "./address";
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
import { ownWindow, recall, remember } from "./remember";
import { type SectionId, sectionOf } from "./sections";
import type { Book, Chapter, Location, ModuleInfo, Place, SearchResults } from "./types";
import { isText, MAIN, useWorkspace } from "./workspace/store";
import { tabsOf } from "./workspace/tree";

export const START: Location = { book: "JHN", chapter: 1 };

type Library =
  | { status: "loading" }
  | { status: "ready"; info: ModuleInfo; books: Book[]; modules: ModuleInfo[] }
  | { status: "error"; message: string };

export type Reading =
  | { status: "loading"; location: Location }
  | { status: "ready"; location: Location; chapter: Chapter }
  | { status: "error"; location: Location; message: string };

/** The places home is made of. Today is where the app opens, and is the one a page need not name. */
export type HomePlace = "today" | "learn" | "watch" | "explore" | "plans" | "stats" | "yours";

/** What a text pane shows: one of home's places, a book's own page, or the text being read. */
export type Page =
  | { kind: "home"; place?: Exclude<HomePlace, "today"> }
  | { kind: "book"; book: string }
  | { kind: "text" };

/** The place of home a page shows; null on a book's page and on the text. */
export const homePlace = (page: Page): HomePlace | null =>
  page.kind === "home" ? (page.place ?? "today") : null;

/** Verses to bring into view and mark, in the chapter being read. */
export interface Focus extends Location {
  from: number;
  to: number;
  /** Different for every jump, so jumping to the same verse twice still shows it again. */
  key: number;
}

/**
 * What one text pane shows, and in which translation. The leading pane's view is kept at the
 * top of the store (`page`, `reading`, `focus`, and the library's `info` and `books`), where
 * everything that follows the text being read finds it; the other panes' are in `views`.
 */
export interface View {
  page: Page;
  reading: Reading;
  focus: Focus | null;
  info: ModuleInfo | null;
  books: Book[];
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
  /** The text pane last read in. Its view is the one at the top of the store. */
  lead: string;
  page: Page;
  reading: Reading;
  focus: Focus | null;
  /** The other text panes, by their tab's id. */
  views: Record<string, View>;
  /** The book whose chapter grid is open in the sidebar, if any. */
  openBook: string | null;
  collapsedSections: Partial<Record<SectionId, boolean>>;
  sidebarOpen: boolean;
  /** What the sidebar shows: the list of books, or search results. */
  sidebarView: "books" | "search";
  paletteOpen: boolean;
  search: Search;
  start: () => Promise<void>;
  /**
   * Adds a Bible from the file at `path` and switches to it. Rejects with a plain message when
   * the file cannot be added; the library is left as it was.
   */
  addTranslation: (path: string) => Promise<void>;
  /** Removes a Bible the reader added, switching to another first if it is being read. */
  removeTranslation: (id: string) => Promise<void>;
  /**
   * Switches a pane (the lead by default) to another translation, staying at the same place
   * where it has that place.
   */
  chooseTranslation: (id: string, pane?: string) => Promise<void>;
  /**
   * Opens a chapter in a pane, the lead by default. With a verse, also brings it into view,
   * without reloading if it is open. With `show` false the chapter is made ready behind the
   * page being shown, which stays. Linked panes follow the lead.
   */
  goTo: (place: Place, show?: boolean, pane?: string) => Promise<void>;
  /** Shows one of home's places, Today unless another is named. */
  showHome: (pane?: string, place?: HomePlace) => void;
  /** Shows a book's own page, with its chapter grid open in the sidebar. */
  showBook: (code: string, pane?: string) => void;
  /** Starts a text pane that is not the lead, where its tab says. */
  openView: (pane: string) => Promise<void>;
  /** Makes another text pane the lead. Called when the workspace's lead changes. */
  setLead: (pane: string) => void;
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
  lead: MAIN,
  page: { kind: "home" },
  reading: { status: "loading", location: START },
  focus: null,
  views: {},
  openBook: START.book,
  collapsedSections: { apocrypha: true },
  // On a phone the books are a drawer over the page, closed until asked for.
  sidebarOpen: !isCompact(),
  sidebarView: "books",
  paletteOpen: false,
  search: { query: "", status: "idle", results: null, loadingMore: false, key: 0 },
} satisfies Partial<ReaderState>;

// Only the most recent chapter request of a pane may update it, so quick clicks cannot leave
// an older chapter showing under a newer title.
const latestRequest = new Map<string, number>();
// The same for searches: a slow search must not overwrite the results of a newer one.
let latestSearch = 0;
let jumps = 0;
/** Each translation's books, once read. */
const bookLists = new Map<string, Book[]>();

/**
 * Something else that shows the search, such as a search pane in the workspace. It returns
 * true if it took the search, and the sidebar then stays as it is.
 */
let searchHost: (() => boolean) | null = null;
export function setSearchHost(host: (() => boolean) | null): void {
  searchHost = host;
}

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
  return has(books, saved) ? saved : null;
}

function has(books: readonly Book[], place: Location | null): place is Location {
  if (place === null || typeof place.book !== "string" || typeof place.chapter !== "number") {
    return false;
  }
  const book = books.find((candidate) => candidate.code === place.book);
  return book?.chapters.includes(place.chapter) ?? false;
}

/** The id of the translation being read, for `useReader`; empty until the library is there. */
export const translationId = ({ library }: ReaderState): string =>
  library.status === "ready" ? library.info.id : "";

/** The view of pane `id`, wherever it is kept. */
export function viewOf(state: ReaderState, id: string): View | undefined {
  if (id === state.lead) {
    const ready = state.library.status === "ready" ? state.library : null;
    return {
      page: state.page,
      reading: state.reading,
      focus: state.focus,
      info: ready?.info ?? null,
      books: ready?.books ?? [],
    };
  }
  return state.views[id];
}

/** The change to the store that changes pane `id`'s view by `change`. */
function patchView(state: ReaderState, id: string, change: Partial<View>): Partial<ReaderState> {
  if (id === state.lead) {
    const { info, books, ...rest } = change;
    const out: Partial<ReaderState> = { ...rest };
    if ((info || books) && state.library.status === "ready") {
      out.library = {
        ...state.library,
        ...(info ? { info } : {}),
        ...(books ? { books } : {}),
      };
    }
    return out;
  }
  const view = state.views[id];
  if (view === undefined) return {};
  return { views: { ...state.views, [id]: { ...view, ...change } } };
}

/** The other linked text panes that follow `lead`, if it is linked itself. */
function followers(lead: string): string[] {
  const { root, tabs } = useWorkspace.getState();
  const leading = tabs[lead];
  if (!isText(leading) || !leading.linked) return [];
  return tabsOf(root).filter((id) => {
    const tab = tabs[id];
    return id !== lead && isText(tab) && tab.linked;
  });
}

/** A translation's books, read once. */
async function booksOf(module: string): Promise<Book[]> {
  const known = bookLists.get(module);
  if (known !== undefined) return known;
  const books = await listBooks(module);
  bookLists.set(module, books);
  return books;
}

export const useReader = create<ReaderState>()((set, get) => {
  /**
   * Opens a chapter in pane `pane`. `fade` lets the old page fade into the new; panes that
   * follow the lead change with it, without a fade of their own.
   */
  async function go(pane: string, place: Place, show: boolean, fade: boolean): Promise<void> {
    const before = viewOf(get(), pane);
    if (before === undefined) return;
    const location: Location = { book: place.book, chapter: place.chapter };
    const focus: Focus | null =
      place.verse === undefined
        ? null
        : { ...location, from: place.verse, to: place.to ?? place.verse, key: ++jumps };
    const { reading, page } = before;
    const here =
      reading.location.book === location.book && reading.location.chapter === location.chapter;
    // A verse in the chapter already open is only brought into view.
    const open = focus !== null && reading.status === "ready" && here;
    const request = open ? (latestRequest.get(pane) ?? 0) : (latestRequest.get(pane) ?? 0) + 1;
    latestRequest.set(pane, request);

    const update = () => {
      set((state) => {
        const view = viewOf(state, pane);
        if (view === undefined) return {};
        const lead = pane === state.lead;
        const change: Partial<View> = {};
        if (show && view.page.kind !== "text") change.page = { kind: "text" };
        if (open) return { ...patchView(state, pane, { ...change, focus }) };
        change.reading = { status: "loading", location };
        change.focus = focus;
        if (!lead) return patchView(state, pane, change);
        const { library } = state;
        const book =
          library.status === "ready"
            ? library.books.find((candidate) => candidate.code === location.book)
            : undefined;
        return {
          ...patchView(state, pane, change),
          // On a phone the drawer gets out of the way of the place it opened.
          ...(show && isCompact() ? { sidebarOpen: false } : {}),
          openBook: location.book,
          // The sidebar should always be able to show where the reader is.
          collapsedSections:
            book === undefined
              ? state.collapsedSections
              : { ...state.collapsedSections, [sectionOf(book).id]: false },
        };
      });
      if (open && show && pane === get().lead && isCompact()) set({ sidebarOpen: false });
    };
    // Another page, or another chapter, fades in; a verse in the same chapter is glided to.
    const pending = turn(fade && show && (page.kind !== "text" || !here), update);
    if (pending !== undefined) await pending;
    if (open) return;

    try {
      // Every pane names its own translation: the one being read is shared by the app's
      // windows (windows.ts), so another window may have chosen another for the moment.
      const module = viewOf(get(), pane)?.info?.id;
      const chapter = await getChapter(location.book, location.chapter, module);
      if (request === latestRequest.get(pane)) {
        set((state) => patchView(state, pane, { reading: { status: "ready", location, chapter } }));
        if (pane === get().lead) remember("location", location);
        useWorkspace.getState().setText(pane, { place: location });
      }
    } catch (error) {
      if (request === latestRequest.get(pane)) {
        set((state) =>
          patchView(state, pane, {
            reading: { status: "error", location, message: errorMessage(error) },
          }),
        );
      }
    }
  }

  /** Linked panes go where the lead went, where their translation has that place. */
  function follow(place: Place): void {
    const state = get();
    for (const pane of followers(state.lead)) {
      const view = state.views[pane];
      if (view === undefined || !has(view.books, place)) continue;
      void go(pane, place, true, false);
    }
  }

  return {
    ...initialState,

    async start() {
      // The workspace says which pane leads; its view is the one this store starts with.
      const workspace = useWorkspace.getState();
      const leading = workspace.tabs[workspace.lead];
      set({ library: { status: "loading" }, lead: workspace.lead });
      let books: Book[];
      let info: ModuleInfo;
      try {
        const modules = await listModules();
        // On the web the address names a translation (address.ts), which comes first.
        const wanted =
          asked?.translation ??
          (isText(leading) ? leading.translation : null) ??
          recall<string>("translation");
        // Said first, before anything else is asked: the web fetches that one and opens with it.
        info =
          wanted !== null && modules.some((module) => module.id === wanted)
            ? await chooseModule(wanted)
            : await moduleInfo();
        books = await listBooks(info.id);
        bookLists.set(info.id, books);
        set({ library: { status: "ready", info, books, modules } });
      } catch (error) {
        set({ library: { status: "error", message: errorMessage(error) } });
        return;
      }
      // An address opens on the place it names, in its translation, which the pane keeps.
      const named = asked?.translation === info.id ? placeAsked(books, asked) : null;
      if (asked?.translation === info.id) {
        remember("translation", info.id);
        useWorkspace.getState().setText(get().lead, { translation: info.id });
      }
      if (named !== null && named.chapter !== null) {
        const { book, chapter, verse } = named;
        await go(get().lead, { book, chapter, ...(verse === null ? {} : { verse }) }, true, true);
        return;
      }
      if (named !== null) get().showBook(named.book);
      // One of home's places has an address too.
      else if (askedPlace !== null && askedPlace !== "today") {
        set({ page: { kind: "home", place: askedPlace } });
      }
      // The app opens on the home screen, with the place the reader stopped made ready behind it,
      // which nothing waits for; a window of its own opens on the text it was opened on.
      const text = ownWindow !== null || get().page.kind === "text";
      const opened = go(get().lead, lastPlace(books) ?? get().reading.location, text, true);
      if (text) await opened;
    },

    async chooseTranslation(id, pane = get().lead) {
      const state = get();
      const { library } = state;
      const view = viewOf(state, pane);
      if (library.status !== "ready" || view === undefined || view.info?.id === id) return;
      const lead = pane === state.lead;
      let books: Book[];
      let info: ModuleInfo;
      try {
        if (lead) {
          info = await chooseModule(id);
          books = await listBooks();
          bookLists.set(id, books);
          remember("translation", id);
        } else {
          const found = library.modules.find((module) => module.id === id);
          if (found === undefined) return;
          info = found;
          books = await booksOf(id);
        }
      } catch (error) {
        if (lead) set({ library: { status: "error", message: errorMessage(error) } });
        return;
      }
      set((now) => patchView(now, pane, { info, books }));
      useWorkspace.getState().setText(pane, { translation: id });
      // Stay at the same place. A translation without this chapter opens the book's first
      // chapter, and one without the book opens its own first book.
      const here = viewOf(get(), pane)?.reading.location ?? START;
      const book = books.find((candidate) => candidate.code === here.book) ?? books[0];
      if (book === undefined) return;
      const chapter = book.chapters.includes(here.chapter) ? here.chapter : book.chapters[0];
      if (chapter === undefined) return;
      const page = viewOf(get(), pane)?.page;
      if (page?.kind === "book" && !books.some((candidate) => candidate.code === page.book)) {
        set((now) => patchView(now, pane, { page: { kind: "home" } }));
      }
      await go(pane, { book: book.code, chapter }, viewOf(get(), pane)?.page.kind === "text", lead);
      const { sidebarView, search: current } = get();
      if (lead && sidebarView === "search" && current.query.trim() !== "") {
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

    async goTo(place, show = true, pane = get().lead) {
      const lead = pane === get().lead;
      const going = go(pane, place, show, lead);
      if (lead && show) follow(place);
      await going;
    },

    showHome(pane = get().lead, place = "today") {
      const state = get();
      const view = viewOf(state, pane);
      if (view === undefined) return;
      const page: Page = place === "today" ? { kind: "home" } : { kind: "home", place };
      if (pane !== state.lead) {
        set((now) => patchView(now, pane, { page }));
        return;
      }
      void turn(homePlace(view.page) !== place, () =>
        set({ page, ...(isCompact() ? { sidebarOpen: false } : {}) }),
      );
    },

    showBook(code, pane = get().lead) {
      const state = get();
      const view = viewOf(state, pane);
      if (view === undefined) return;
      if (pane !== state.lead) {
        set((now) => patchView(now, pane, { page: { kind: "book", book: code } }));
        return;
      }
      const { page } = view;
      void turn(page.kind !== "book" || page.book !== code, () =>
        set((now) => {
          const { library } = now;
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
                ? now.collapsedSections
                : { ...now.collapsedSections, [sectionOf(book).id]: false },
          };
        }),
      );
    },

    async openView(pane) {
      const state = get();
      const tab = useWorkspace.getState().tabs[pane];
      const { library } = state;
      if (!isText(tab) || library.status !== "ready") return;
      if (pane === state.lead || state.views[pane] !== undefined) return;
      const info = library.modules.find((module) => module.id === tab.translation) ?? library.info;
      let books: Book[];
      try {
        books = info.id === library.info.id ? library.books : await booksOf(info.id);
      } catch {
        books = library.books;
      }
      // Opened meanwhile, by a second call or by being read in.
      const now = get();
      if (pane === now.lead || now.views[pane] !== undefined) return;
      const place = has(books, tab.place) ? tab.place : now.reading.location;
      set((latest) => ({
        views: {
          ...latest.views,
          [pane]: {
            page: { kind: "text" },
            reading: { status: "loading", location: place },
            focus: null,
            info,
            books,
          },
        },
      }));
      latestRequest.delete(pane);
      await go(pane, place, true, false);
    },

    setLead(pane) {
      const state = get();
      if (pane === state.lead) return;
      const outgoing = viewOf(state, state.lead);
      let incoming = state.views[pane];
      const fresh = incoming === undefined;
      if (incoming === undefined) {
        // A pane read in before it had started: it starts as the lead.
        const tab = useWorkspace.getState().tabs[pane];
        if (!isText(tab) || state.library.status !== "ready") return;
        const library = state.library;
        const info =
          library.modules.find((module) => module.id === tab.translation) ?? library.info;
        incoming = {
          page: { kind: "text" },
          reading: { status: "loading", location: tab.place ?? state.reading.location },
          focus: null,
          info,
          books: bookLists.get(info.id) ?? library.books,
        };
      }
      const views = { ...state.views };
      delete views[pane];
      const open = new Set(tabsOf(useWorkspace.getState().root));
      if (outgoing !== undefined && open.has(state.lead)) views[state.lead] = outgoing;
      const { library } = state;
      const switched =
        library.status === "ready" &&
        incoming.info !== null &&
        incoming.info.id !== library.info.id;
      set({
        lead: pane,
        views,
        page: incoming.page,
        reading: incoming.reading,
        focus: incoming.focus,
        ...(library.status === "ready"
          ? {
              library: {
                ...library,
                info: incoming.info ?? library.info,
                books: incoming.books.length > 0 ? incoming.books : library.books,
              },
            }
          : {}),
      });
      // The translation being read is the lead's: search and the book list go with it.
      const id = switched ? (incoming.info?.id ?? null) : null;
      const using = (async () => {
        if (id === null) return;
        try {
          await chooseModule(id);
        } catch {
          // The translation is there (the pane read it); a failure here leaves the last one.
        }
      })();
      if (incoming.reading.status === "ready") remember("location", incoming.reading.location);
      if (fresh) void using.then(() => go(pane, incoming.reading.location, true, false));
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
      if (searchHost?.() === true) {
        set((state) => ({ search: { ...state.search, key: state.search.key + 1 } }));
      } else {
        set((state) => ({
          sidebarOpen: true,
          sidebarView: "search",
          search: { ...state.search, key: state.search.key + 1 },
        }));
      }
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
  };
});

// The workspace decides which pane leads; this store keeps that pane's view at its top, and
// lets go of the views of panes that were closed.
useWorkspace.subscribe((workspace, before) => {
  if (workspace.lead !== before.lead) useReader.getState().setLead(workspace.lead);
  if (workspace.root !== before.root) {
    const open = new Set(tabsOf(workspace.root));
    const { views } = useReader.getState();
    const gone = Object.keys(views).filter((id) => !open.has(id));
    if (gone.length > 0) {
      const kept = { ...views };
      for (const id of gone) delete kept[id];
      useReader.setState({ views: kept });
    }
  }
});
