import { BookOpenText, ChevronDown, ChevronRight, Cloud, House, Library } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { bookName } from "../navigation";
import { useNotes } from "../notes";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import { useSync } from "../sync";
import type { Book, Chapter } from "../types";
import { useAbout } from "./AboutDialog";
import { AppearanceOptions } from "./AppearanceMenu";
import { sectionColour } from "./HomePage";
import { SinaiMark } from "./SinaiMark";

/*
 * A phone's way round the app: an ink dock at the foot with its four places (home, the text,
 * the books and the study tools), the sheet for choosing a chapter that the place in it opens,
 * and the settings sheet from home. While the reader reads on down a chapter, the dock folds to
 * the place and how far through it they are; scrolling back up brings it out again.
 */

export type DockPlace = "home" | "read" | "books" | "study";

interface DockState {
  /** Folded to the place while reading on down the text. */
  folded: boolean;
  /** How far down the chapter the text is scrolled, from 0 to 1. */
  progress: number;
  sheet: "place" | "settings" | null;
  setSheet: (sheet: DockState["sheet"]) => void;
  setFolded: (folded: boolean) => void;
  /** The text was scrolled: `top` of a scroller `height` tall showing `view` of it. */
  scrolled: (top: number, height: number, view: number) => void;
}

/** How far the text must move one way before the dock folds or comes back, in pixels. */
const TRAVEL = 24;
let lastTop = 0;
let travel = 0;

export const useDock = create<DockState>()((set, get) => ({
  folded: false,
  progress: 0,
  sheet: null,
  setSheet: (sheet) => set({ sheet }),
  setFolded: (folded) => set({ folded }),
  scrolled(top, height, view) {
    const room = height - view;
    const step = top - lastTop;
    lastTop = top;
    travel = Math.sign(step) === Math.sign(travel) ? travel + step : step;
    let { folded } = get();
    // Out at the top of a chapter and at its end, where the way on is.
    if (top < 80 || room - top < 160) folded = false;
    else if (travel > TRAVEL) folded = true;
    else if (travel < -TRAVEL) folded = false;
    const progress = room > 0 ? Math.min(1, Math.max(0, Math.round((top / room) * 100) / 100)) : 1;
    if (folded !== get().folded || progress !== get().progress) set({ folded, progress });
  },
}));

/** Which of the four places is showing. A book's own page belongs to the books. */
export function useDockPlace(): DockPlace {
  const page = useReader((state) => state.page.kind);
  const books = useReader((state) => state.sidebarOpen);
  const study = useNotes((state) => state.panelOpen);
  if (study) return "study";
  if (books || page === "book") return "books";
  return page === "home" ? "home" : "read";
}

/** Goes to one of the four places. */
export function goToPlace(place: DockPlace) {
  const reader = useReader.getState();
  const notes = useNotes.getState();
  if (place === "study") {
    notes.setPanelOpen(true);
    return;
  }
  if (notes.panelOpen) notes.setPanelOpen(false);
  if (place === "books") {
    useReader.setState({ sidebarOpen: true });
    return;
  }
  if (reader.sidebarOpen) useReader.setState({ sidebarOpen: false });
  if (place === "home") reader.showHome();
  else if (reader.page.kind !== "text") void reader.goTo(reader.reading.location);
}

/** Words read in a minute, to say how long the rest of a chapter takes. */
const WORDS_A_MINUTE = 220;

function wordsIn(chapter: Chapter): number {
  let words = 0;
  for (const verse of chapter.verses) {
    for (const node of verse.nodes) {
      if ("text" in node && !("heading" in node))
        words += node.text.split(/\s+/).filter(Boolean).length;
    }
  }
  return words;
}

export function Dock({ books }: { books: readonly Book[] }) {
  const place = useDockPlace();
  const location = useReader((state) => state.reading.location);
  const chapter = useReader((state) =>
    state.reading.status === "ready" ? state.reading.chapter : null,
  );
  const folded = useDock((state) => state.folded) && place === "read";
  const progress = useDock((state) => state.progress);
  const words = useMemo(() => (chapter === null ? 0 : wordsIn(chapter)), [chapter]);
  const name = `${bookName(books, location.book)} ${location.chapter}`;
  const minutes = Math.ceil((words * (1 - progress)) / WORDS_A_MINUTE);

  // A new chapter starts with the dock out.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only for a new place
  useEffect(() => {
    useDock.getState().setFolded(false);
  }, [location.book, location.chapter]);

  const item = (to: DockPlace, label: string, icon: ReactNode) => (
    <button
      type="button"
      className="dock-item"
      aria-label={label}
      aria-current={place === to ? "page" : undefined}
      onClick={() => goToPlace(to)}
    >
      {icon}
    </button>
  );

  return (
    <nav className="dock" aria-label="Places" data-folded={folded ? "" : undefined}>
      <div className="dock-bar" inert={folded}>
        {item("home", "Home", <House size={21} strokeWidth={1.6} aria-hidden="true" />)}
        <button
          type="button"
          className="dock-place"
          aria-current={place === "read" ? "page" : undefined}
          aria-label={place === "read" ? `Choose a chapter. Now reading ${name}` : `Read ${name}`}
          onClick={() =>
            place === "read" ? useDock.getState().setSheet("place") : goToPlace("read")
          }
        >
          <span className="dock-square" aria-hidden="true" />
          <span className="dock-place-name">{name}</span>
          <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className="dock-chevron" />
        </button>
        {item("books", "Books", <Library size={21} strokeWidth={1.6} aria-hidden="true" />)}
        {item("study", "Study", <BookOpenText size={21} strokeWidth={1.6} aria-hidden="true" />)}
      </div>
      <button
        type="button"
        className="dock-pill"
        inert={!folded}
        aria-label={`Show the places. Reading ${name}`}
        onClick={() => useDock.getState().setFolded(false)}
      >
        <span className="dock-square" aria-hidden="true" />
        <span className="dock-place-name">{name}</span>
        {minutes > 0 ? <span className="dock-pill-left">· {minutes} min left</span> : null}
        <span className="dock-pill-progress" style={{ width: `${progress * 100}%` }} />
      </button>
    </nav>
  );
}

/** A sheet from the foot of the screen over a scrim; Escape or the scrim puts it away. */
function Sheet({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sheet.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <>
      <button
        type="button"
        className="sheet-scrim"
        aria-label={`Close ${label.toLowerCase()}`}
        onClick={onClose}
      />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="sheet"
      >
        <span className="sheet-grabber" aria-hidden="true" />
        {children}
      </div>
    </>
  );
}

/** The sheet the place in the dock opens: the chapters of a book, and the books either side. */
function PlaceSheet({ books, onClose }: { books: readonly Book[]; onClose: () => void }) {
  const location = useReader((state) => state.reading.location);
  const goTo = useReader((state) => state.goTo);
  const record = useNotes((state) => state.progress.read);
  const [code, setCode] = useState(location.book);
  const at = books.findIndex((book) => book.code === code);
  const book = books[at];
  const readIn = (target: Book) =>
    new Set(record.filter((entry) => entry.book === target.code).map((entry) => entry.chapter));
  if (book === undefined) return null;
  const read = readIn(book);
  const section = sectionOf(book);
  const either = [books[at - 1], books[at + 1]].filter((near): near is Book => near !== undefined);

  return (
    <Sheet label="Choose a chapter" onClose={onClose}>
      <div className="sheet-head tint" style={sectionColour(section)}>
        <div className="min-w-0">
          <p className="caps m-0">{section.label}</p>
          <h2 className="sheet-title">{book.name}</h2>
        </div>
        <span className="sheet-count">
          {read.size} of {book.chapters.length} read
        </span>
      </div>
      <div className="index-chapters sheet-chapters">
        {book.chapters.map((chapter) => {
          const here = location.book === book.code && location.chapter === chapter;
          return (
            <button
              key={chapter}
              type="button"
              className="index-chapter"
              aria-label={`${book.name} ${chapter}${read.has(chapter) ? ", read" : ""}`}
              aria-current={here ? "page" : undefined}
              data-read={read.has(chapter) ? "" : undefined}
              onClick={() => {
                onClose();
                void goTo({ book: book.code, chapter });
              }}
            >
              {chapter}
            </button>
          );
        })}
      </div>
      <h3 className="index-group sheet-group">Either side</h3>
      {either.map((near) => {
        const done = readIn(near).size;
        const own = sectionOf(near);
        return (
          <button
            key={near.code}
            type="button"
            className="index-row tint"
            style={sectionColour(own)}
            onClick={() => setCode(near.code)}
          >
            <span className="index-row-name">{near.name}</span>
            <span className="meter index-row-meter" aria-hidden="true">
              <span style={{ width: `${(done / near.chapters.length) * 100}%` }} />
            </span>
            <span className="index-row-count">
              {done > 0 ? `${done}/` : null}
              {near.chapters.length}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        className="sheet-row"
        onClick={() => {
          onClose();
          goToPlace("books");
        }}
      >
        <Library size={18} strokeWidth={1.6} aria-hidden="true" />
        <span className="flex-1">All books</span>
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="text-faint" />
      </button>
    </Sheet>
  );
}

/** Settings, from home: how the text looks, sync, and about Sinai. */
function SettingsSheet({ onClose }: { onClose: () => void }) {
  const syncing = useSync((state) => state.status?.server != null);
  return (
    <Sheet label="Settings" onClose={onClose}>
      <div className="sheet-head">
        <h2 className="sheet-title">Settings</h2>
        <button type="button" className="sheet-done" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="sheet-options">
        <AppearanceOptions />
      </div>
      <button
        type="button"
        className="sheet-row"
        onClick={() => {
          onClose();
          useSync.getState().setDialogOpen(true);
        }}
      >
        <Cloud size={18} strokeWidth={1.6} aria-hidden="true" />
        <span className="flex-1">Sync</span>
        <span className="text-faint">{syncing ? "On" : "Set up"}</span>
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="text-faint" />
      </button>
      <button
        type="button"
        className="sheet-row"
        onClick={() => {
          onClose();
          useAbout.getState().setOpen(true);
        }}
      >
        <SinaiMark width={22} />
        <span className="flex-1">About Sinai</span>
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="text-faint" />
      </button>
    </Sheet>
  );
}

/** Whichever sheet is open. */
export function DockSheets({ books }: { books: readonly Book[] }) {
  const sheet = useDock((state) => state.sheet);
  const close = useMemo(() => () => useDock.getState().setSheet(null), []);
  if (sheet === "place") return <PlaceSheet books={books} onClose={close} />;
  if (sheet === "settings") return <SettingsSheet onClose={close} />;
  return null;
}
