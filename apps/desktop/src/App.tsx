import { useEffect, useRef, useState } from "react";
import {
  askedNow,
  leaveAhead,
  placeAsked,
  placeNow,
  placeOpened,
  questionNow,
  showAddress,
  TODAY,
} from "./address";
import { onOpenedAt, openedAt } from "./api";
import { useCompact } from "./compact";
import { BookPage } from "./components/BookPage";
import { Dock, DockSheets, useDock } from "./components/Dock";
import { FilmFetch } from "./components/FilmFetch";
import { Heard } from "./components/Heard";
import { HomePage } from "./components/HomePage";
import { Listening } from "./components/Listening";
import { Palette } from "./components/Palette";
import { Reader } from "./components/Reader";
import { Settings } from "./components/Settings";
import { Sidebar } from "./components/Sidebar";
import { SinaiMark } from "./components/SinaiMark";
import { StudyDrawer } from "./components/StudyDrawer";
import { VersePicture } from "./components/VersePicture";
import { WindowBar } from "./components/WindowBar";
import { Workspace } from "./components/Workspace";
import { useKept } from "./film/kept";
import { useSwipes } from "./gestures";
import { useLearn } from "./learn";
import { fetchVoices } from "./naturalVoices";
import { useNews } from "./news";
import { useNotes } from "./notes";
import { showPlace } from "./places";
import { ownWindow } from "./remember";
import { keepReminder } from "./reminder";
import { sectionOf } from "./sections";
import { useReader } from "./store";
import { keepInSync, useSync } from "./sync";
import { lookForUpdates } from "./updates";
import { joinWindows } from "./windows";
import { registerBuiltins } from "./workspace/builtins";
import { commandFor } from "./workspace/registry";
import { listenForZoom } from "./zoom";

registerBuiltins();

/**
 * On the web, waits until a chapter is drawn under the ready-made page: its text comes a moment
 * after the app is ready, with the guide above it.
 */
async function drawn(): Promise<void> {
  while (
    document.getElementById("ahead") !== null &&
    useReader.getState().page.kind === "text" &&
    document.querySelector(".chapter-enter-late, .page [role=alert]") === null
  ) {
    await new Promise(requestAnimationFrame);
  }
}

/** How many of the browser's steps back or forward are being followed: the address leads then. */
let returning = 0;

/**
 * On the web the address follows what the leading pane shows, once it is there to show. While
 * the ready-made page lies over the app, the address is that page's own.
 */
function followAddress(
  { library, page, reading }: ReturnType<typeof useReader.getState>,
  replace = false,
): void {
  if (import.meta.env.MODE !== "web" || document.getElementById("ahead") !== null) return;
  if (library.status !== "ready" || reading.status === "loading" || returning > 0) return;
  showAddress(
    {
      info: library.info,
      books: library.books,
      page,
      location: reading.location,
      question: useLearn.getState().question,
    },
    replace,
  );
}

/** Shows what the address says, after the browser's Back or Forward. */
async function returnToAddress(): Promise<void> {
  const reader = useReader.getState;
  const before = reader().library;
  if (import.meta.env.MODE !== "web" || before.status !== "ready") return;
  const asked = askedNow();
  returning++;
  try {
    if (asked !== null && before.modules.some((module) => module.id === asked.translation)) {
      await reader().chooseTranslation(asked.translation);
    }
    const { library } = reader();
    const place =
      asked === null || library.status !== "ready" ? null : placeAsked(library.books, asked);
    if (place === null) {
      const home = placeNow() ?? "today";
      if (home === "learn") useLearn.setState({ question: questionNow(), verse: null });
      reader().showHome(undefined, home);
    } else if (place.chapter === null) reader().showBook(place.book);
    else {
      const { book, chapter, verse } = place;
      await reader().goTo({ book, chapter, ...(verse === null ? {} : { verse }) });
    }
  } finally {
    returning--;
  }
  followAddress(reader(), true);
}

/**
 * Goes to the verse a widget was pressed at, in the translation being read; a press on the day's
 * reminder goes to Today.
 */
async function openFromOutside(url: string): Promise<void> {
  if (url === TODAY) return showPlace("today");
  const { library, goTo } = useReader.getState();
  if (library.status !== "ready") return;
  const place = await placeOpened(url, library.info.id, library.books);
  if (place !== null) await goTo(place);
}

export function App() {
  const library = useReader((state) => state.library);
  const start = useReader((state) => state.start);
  const sidebarOpen = useReader((state) => state.sidebarOpen);
  const sidebarView = useReader((state) => state.sidebarView);
  // On a phone the notes' state shows the study tools, at the tool used last.
  const notesOpen = useNotes((state) => state.panelOpen);
  // While the reader reads on down the text, the dock folds and the bar steps aside.
  const folded = useDock((state) => state.folded);
  const page = useReader((state) => state.page);
  // A book's page wears the book's colour; home wears the colour of the place to go back to.
  const book = useReader((state) =>
    state.page.kind === "book" ? state.page.book : state.reading.location.book,
  );

  // The ready-made page of the web lies over the app until the app shows the same place.
  const [ahead, setAhead] = useState(() => document.getElementById("ahead") !== null);
  useEffect(() => {
    void start().then(async () => {
      // On the web the page came ready-made and lies over the app (address.ts), unseen unless
      // the app was long in coming. Now the app shows the same place it goes, and the verse the
      // reader had reached comes into view.
      // Without the Bible text it stays: it can still be read.
      if (useReader.getState().library.status !== "ready") return;
      await drawn();
      const state = useReader.getState();
      const verse = leaveAhead();
      setAhead(false);
      if (verse !== null && state.page.kind === "text") {
        void state.goTo({ ...state.reading.location, verse });
      }
      followAddress(state, true);
      // A press on a widget started the app: it opens at the widget's verse.
      const url = await openedAt();
      if (url !== null) await openFromOutside(url);
    });
  }, [start]);
  // And one while the app is open goes there.
  useEffect(() => onOpenedAt((url) => void openFromOutside(url)), []);
  useEffect(() => useReader.subscribe((state) => followAddress(state)), []);
  useEffect(() => useLearn.subscribe(() => followAddress(useReader.getState())), []);
  // The day's reminder is set afresh each time the app is opened.
  useEffect(() => (ownWindow === null ? keepReminder() : undefined), []);
  useEffect(() => {
    const back = () => void returnToAddress();
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  // A window of its own shows how sync stands; the main window does the syncing, the looking for
  // updates and the downloading of the voices.
  useEffect(() => {
    if (ownWindow === null) return keepInSync();
    void useSync.getState().load();
  }, []);
  useEffect(() => {
    if (ownWindow !== null) return;
    void lookForUpdates();
    void fetchVoices();
    // Which films are on this device; none is fetched before the reader asks for it.
    void useKept.getState().load();
    void useNews.getState().load();
    // Again now and then, for a window left open for days and a look that failed. It is still at
    // most one a day.
    const timer = setInterval(() => void lookForUpdates(), 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => joinWindows(), []);

  // On a phone the books and the study tools are screens of their own: one at a time.
  const compact = useCompact();
  // A window made narrow, or zoomed in as far, goes over to that layout at the page. Wide again,
  // what stood beside the page is back.
  const wasCompact = useRef(compact);
  const beside = useRef({ books: false, notes: false });
  useEffect(() => {
    if (wasCompact.current === compact) return;
    wasCompact.current = compact;
    if (compact) {
      beside.current = {
        books: useReader.getState().sidebarOpen,
        notes: useNotes.getState().panelOpen,
      };
    }
    const { books, notes } = compact ? { books: false, notes: false } : beside.current;
    useReader.setState({ sidebarOpen: books });
    if (useNotes.getState().panelOpen !== notes) useNotes.getState().setPanelOpen(notes);
  }, [compact]);
  useEffect(() => {
    if (compact && notesOpen) useReader.setState({ sidebarOpen: false });
  }, [compact, notesOpen]);
  useEffect(() => {
    if (compact && sidebarOpen && useNotes.getState().panelOpen) {
      useNotes.getState().setPanelOpen(false);
    }
  }, [compact, sidebarOpen]);
  // There a finger turns the chapter across the text.
  const shell = useRef<HTMLDivElement>(null);
  useSwipes(shell, compact);

  // The whole app wears the colour of the part of the Bible being read. The hue turns the
  // short way round the colour wheel, so going from one section to another never flashes
  // through the colours between them; it may therefore run past 360 or below 0. A ready-made
  // page comes in its own colour, which stays until the app has found the place.
  useEffect(() => {
    if (ahead) return;
    const section = sectionOf({ code: book });
    const { style } = document.documentElement;
    const from = Number(style.getPropertyValue("--accent-h") || section.hue);
    const turn = ((((section.hue - from) % 360) + 540) % 360) - 180;
    style.setProperty("--accent-h", String(from + turn));
    style.setProperty("--accent-c", String(section.chroma));
  }, [book, ahead]);

  useEffect(() => listenForZoom(), []);

  // The keys of every command registered (see workspace/builtins.tsx).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const found = commandFor(event);
      if (found === undefined) return;
      event.preventDefault();
      found.run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      ref={shell}
      className="shell"
      // The window moves by the heads and, in Inset, by the ground around the page.
      data-tauri-drag-region
      data-sidebar={sidebarOpen ? "open" : "closed"}
      data-view={sidebarView}
      // On a computer the notes are a pane of the workspace; on a phone, the study drawer.
      data-notes={compact ? (notesOpen ? "open" : "closed") : undefined}
      data-folded={
        compact && folded && page.kind === "text" && !sidebarOpen && !notesOpen ? "" : undefined
      }
      data-workspace={compact ? undefined : ""}
    >
      {library.status === "ready" && !compact ? (
        <>
          <Sidebar books={library.books} />
          <div className="desk">
            <WindowBar />
            <Workspace />
          </div>
          <Palette books={library.books} />
          <Settings />
          <VersePicture />
          <Listening books={library.books} />
          <Heard books={library.books} />
          <FilmFetch />
        </>
      ) : library.status === "ready" ? (
        <>
          <Sidebar books={library.books} />
          {page.kind === "home" ? (
            <HomePage info={library.info} books={library.books} />
          ) : page.kind === "book" ? (
            // Each book's page opens at its top, not where the last one was left.
            <BookPage key={page.book} info={library.info} books={library.books} code={page.book} />
          ) : (
            <Reader info={library.info} books={library.books} />
          )}
          <StudyDrawer books={library.books} />
          <Dock books={library.books} />
          <DockSheets books={library.books} />
          <Palette books={library.books} />
          <Settings />
          <VersePicture />
          <Listening books={library.books} />
          <Heard books={library.books} />
          <FilmFetch />
        </>
      ) : (
        <>
          <div className="sidebar" />
          <main className="pane">
            {library.status === "loading" ? (
              <div className="startup quiet-loading" role="status">
                <SinaiMark width={56} className="text-muted" />
                Loading…
                {import.meta.env.MODE === "web" && <Fetching />}
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[44rem] px-14 pt-[108px]">
                <div role="alert" className="max-w-[520px] text-[14px]">
                  <SinaiMark width={40} className="mb-5 block text-muted" />
                  <h1 className="mb-2 font-semibold text-[20px] text-ink">
                    The Bible text isn't available
                  </h1>
                  <p className="text-muted">{library.message}</p>
                  {import.meta.env.MODE === "web" ? (
                    <p className="mt-3 text-muted">
                      Check your connection and reload the page. Sinai needs a recent browser.
                    </p>
                  ) : (
                    <p className="mt-3 text-muted">
                      Build the module by running{" "}
                      <code className="rounded-[5px] bg-active px-1.5 py-0.5 text-[12.5px] text-ink">
                        pnpm modules
                      </code>{" "}
                      in the repository root, then restart the app.
                    </p>
                  )}
                </div>
              </div>
            )}
          </main>
        </>
      )}
    </div>
  );
}

/** On the web, how much of the Bible text has come in, while the reader waits for it. */
function Fetching() {
  const [shown, setShown] = useState("");
  useEffect(() => {
    const megabytes = (bytes: number) => (bytes / 1e6).toFixed(1);
    const show = (event: Event) => {
      const { fetched, total } = (event as CustomEvent<{ fetched: number; total: number }>).detail;
      setShown(`${megabytes(fetched)} of ${megabytes(total)} MB`);
    };
    window.addEventListener("sinai-fetching", show);
    return () => window.removeEventListener("sinai-fetching", show);
  }, []);
  return shown && <span className="tabular-nums">{shown}</span>;
}
