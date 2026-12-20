import { ArrowRight, ChevronLeft, ChevronRight, NotebookPen, PanelLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppearance } from "../appearance";
import { bookName, neighbours } from "../navigation";
import { useNotes } from "../notes";
import { sectionOf } from "../sections";
import { useVerseSelection, versesAsText } from "../selection";
import { useReader } from "../store";
import type { Book, Colour, Location, ModuleInfo } from "../types";
import { AppearanceMenu } from "./AppearanceMenu";
import { ChapterText, type Markup } from "./ChapterText";
import { SelectionBar } from "./SelectionBar";
import { TranslationMenu } from "./TranslationMenu";

const NO_HIGHLIGHTS: Readonly<Record<number, Colour>> = {};

/** `16`, or `16–18` for a range. */
const verseLabel = (from: number, to: number) => (from === to ? `${from}` : `${from}\u2013${to}`);

export function Reader({ info, books }: { info: ModuleInfo; books: readonly Book[] }) {
  const reading = useReader((state) => state.reading);
  const focus = useReader((state) => state.focus);
  const goTo = useReader((state) => state.goTo);
  const scroller = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const { location } = reading;
  const name = bookName(books, location.book);
  const place = `${location.book} ${location.chapter}`;
  const { previous, next } = neighbours(books, location);
  const layout = useAppearance((state) => state.layout);
  const chapterNotes = useNotes((state) => state.chapter);
  const loadNotes = useNotes((state) => state.loadChapter);
  const page = useRef<HTMLElement>(null);
  const { selection, marked, pickVerse, clear, press, measure } = useVerseSelection(page, place);

  // The reader's own notes and highlights for the chapter come with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: loaded again only for a new place
  useEffect(() => {
    void loadNotes(location);
  }, [place, loadNotes]);

  const mine = chapterNotes?.place === place ? chapterNotes : null;
  const highlights = mine?.highlights ?? NO_HIGHLIGHTS;
  const markup = useMemo<Markup>(() => {
    const noted = new Map<number, string>();
    for (const note of mine?.notes ?? []) {
      const passage = note.passage;
      if (passage === null) continue;
      const verse = passage.chapter === location.chapter ? passage.verse : 1;
      if (!noted.has(verse)) noted.set(verse, note.id);
    }
    return {
      highlights,
      selected: marked !== null && !marked.byText ? marked : null,
      noted,
      onVerse: pickVerse,
      onNote: (id) => useNotes.getState().show(id),
    };
  }, [mine, highlights, marked, pickVerse, location.chapter]);

  // A chapter arrives from the side it lies on: later ones from the right, earlier ones from
  // the left. Where the reader came from is kept until the place changes again.
  const order = books.findIndex((book) => book.code === location.book) * 1000 + location.chapter;
  const [arrival, setArrival] = useState({ place, order, from: "start" });
  if (arrival.place !== place) {
    setArrival({ place, order, from: order > arrival.order ? "forward" : "back" });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new chapter starts at the top
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
    setScrolled(false);
  }, [place]);

  // A verse jumped to is brought to the upper part of the page: at once in a chapter that has
  // just opened, smoothly in one already being read.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (reading.status !== "ready") return;
    const wasShown = shown.current === place;
    shown.current = place;
    const box = scroller.current;
    if (focus === null || `${focus.book} ${focus.chapter}` !== place || box === null) return;
    const verse = box.querySelector(`[data-verse="${focus.from}"]`);
    if (verse === null) return;
    const top = verse.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    box.scrollTo?.({
      top: Math.max(0, top - Math.max(96, box.clientHeight * 0.22)),
      behavior: wasShown && !still ? "smooth" : "auto",
    });
  }, [reading.status, place, focus]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const target =
        event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : null;
      if (target === null) return;
      event.preventDefault();
      void goTo(target);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previous, next, goTo]);

  return (
    <main className="pane" data-scrolled={scrolled}>
      <TopBar
        info={info}
        books={books}
        location={location}
        previous={previous}
        next={next}
        onGo={goTo}
      />
      <div className="glow" aria-hidden="true" />
      <div
        ref={scroller}
        className="scroller"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 8)}
      >
        <article
          ref={page}
          className="page"
          lang={info.language}
          data-from={arrival.from}
          // A right-click keeps the verses picked: the menu it opens acts on them.
          onPointerDown={(event) => event.button === 0 && press(event.target)}
        >
          <h1 key={`title ${place}`} className="chapter-title chapter-enter">
            {name} <span className="chapter-number">{location.chapter}</span>
          </h1>

          {reading.status === "loading" ? (
            <p className="quiet-loading text-faint">Loading…</p>
          ) : reading.status === "error" ? (
            <div role="alert" className="text-[14px] text-muted">
              <p className="font-medium text-ink">
                {name} {location.chapter} could not be shown.
              </p>
              <p className="mt-1">{reading.message}</p>
            </div>
          ) : (
            <div key={`text ${place}`} className="chapter-enter-late">
              <ChapterText
                // A new jump starts the verse's mark afresh, even to the same verse.
                key={focus?.key ?? "none"}
                verses={reading.chapter.verses}
                layout={layout}
                focus={focus !== null && `${focus.book} ${focus.chapter}` === place ? focus : null}
                markup={markup}
              />
            </div>
          )}

          {next === null || reading.status !== "ready" ? null : (
            <Continue key={`end ${place}`} target={next} books={books} onGo={goTo} />
          )}
        </article>
      </div>
      {selection === null || reading.status !== "ready" ? null : (
        <SelectionBar
          label={verseLabel(selection.from, selection.to)}
          current={sharedColour(highlights, selection.from, selection.to)}
          highlighted={anyHighlighted(highlights, selection.from, selection.to)}
          measure={measure}
          onHighlight={(colour) => {
            void useNotes.getState().highlight(location, selection.from, selection.to, colour);
            clear();
          }}
          onNote={() => {
            void useNotes.getState().startNote({
              book: location.book,
              chapter: location.chapter,
              verse: selection.from,
              end_chapter: location.chapter,
              end_verse: selection.to,
            });
            clear();
          }}
          onCopy={() => {
            const reference = `${name} ${location.chapter}:${verseLabel(selection.from, selection.to)}`;
            const text = versesAsText(
              reading.chapter.verses,
              selection.from,
              selection.to,
              reference,
            );
            void navigator.clipboard?.writeText(text);
            clear();
          }}
        />
      )}
    </main>
  );
}

/** The colour all of verses `from` to `to` are highlighted in, if they share one. */
function sharedColour(
  highlights: Readonly<Record<number, Colour>>,
  from: number,
  to: number,
): Colour | null {
  const first = highlights[from];
  if (first === undefined) return null;
  for (let verse = from + 1; verse <= to; verse++) {
    if (highlights[verse] !== first) return null;
  }
  return first;
}

function anyHighlighted(highlights: Readonly<Record<number, Colour>>, from: number, to: number) {
  for (let verse = from; verse <= to; verse++) {
    if (highlights[verse] !== undefined) return true;
  }
  return false;
}

const NO_MODULES: readonly ModuleInfo[] = [];

function TopBar({
  info,
  books,
  location,
  previous,
  next,
  onGo,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  location: Location;
  previous: Location | null;
  next: Location | null;
  onGo: (location: Location) => Promise<void>;
}) {
  const sidebarOpen = useReader((state) => state.sidebarOpen);
  const modules = useReader((state) =>
    state.library.status === "ready" ? state.library.modules : NO_MODULES,
  );
  const toggleSidebar = useReader((state) => state.toggleSidebar);
  const setPaletteOpen = useReader((state) => state.setPaletteOpen);
  const book = books.find((candidate) => candidate.code === location.book);
  const label = (target: Location) => `${bookName(books, target.book)} ${target.chapter}`;

  return (
    <header className="topbar" data-tauri-drag-region>
      <button
        type="button"
        className="icon-button"
        aria-label={sidebarOpen ? "Hide the book list" : "Show the book list"}
        aria-pressed={sidebarOpen}
        onClick={toggleSidebar}
      >
        <PanelLeft size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-label={`Go to another place. Now reading ${bookName(books, location.book)} ${location.chapter}`}
        className="ml-1 flex h-7 min-w-0 items-center gap-2 rounded-md px-2 text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
        {book === undefined ? null : (
          <>
            <span className="truncate">{sectionOf(book).label}</span>
            <ChevronRight
              size={12}
              strokeWidth={2}
              aria-hidden="true"
              className="flex-none text-faint"
            />
          </>
        )}
        <span className="truncate font-medium text-ink">
          {bookName(books, location.book)} {location.chapter}
        </span>
      </button>

      <div className="ml-auto flex flex-none items-center gap-0.5">
        <TranslationMenu info={info} modules={modules} />
        <button
          type="button"
          className="icon-button"
          aria-label={
            previous === null ? "Previous chapter" : `Previous chapter: ${label(previous)}`
          }
          title={previous === null ? undefined : label(previous)}
          disabled={previous === null}
          onClick={() => previous !== null && void onGo(previous)}
        >
          <ChevronLeft size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={next === null ? "Next chapter" : `Next chapter: ${label(next)}`}
          title={next === null ? undefined : label(next)}
          disabled={next === null}
          onClick={() => next !== null && void onGo(next)}
        >
          <ChevronRight size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <NotesButton />
        <AppearanceMenu />
      </div>
    </header>
  );
}

/** Shows or hides the notes beside the text, with a dot when this chapter has some. */
function NotesButton() {
  const open = useNotes((state) => state.panelOpen);
  const setPanelOpen = useNotes((state) => state.setPanelOpen);
  const place = useReader(
    (state) => `${state.reading.location.book} ${state.reading.location.chapter}`,
  );
  const some = useNotes(
    (state) => state.chapter?.place === place && state.chapter.notes.length > 0,
  );
  return (
    <button
      type="button"
      className="icon-button relative"
      aria-label={open ? "Hide notes" : "Show notes"}
      aria-pressed={open}
      title={open ? "Hide notes" : "Show notes"}
      onClick={() => setPanelOpen(!open)}
    >
      <NotebookPen size={16} strokeWidth={1.75} aria-hidden="true" />
      {some && !open ? (
        <span
          aria-hidden="true"
          className="absolute top-[5px] right-[5px] size-[5px] rounded-full bg-accent"
        />
      ) : null}
    </button>
  );
}

/** The quiet way on at the foot of a chapter: the next one, named as a title is. */
function Continue({
  target,
  books,
  onGo,
}: {
  target: Location;
  books: readonly Book[];
  onGo: (location: Location) => Promise<void>;
}) {
  const name = bookName(books, target.book);
  return (
    <nav aria-label="Chapters" className="chapter-end">
      <button
        type="button"
        className="continue"
        aria-label={`Continue to ${name} ${target.chapter}`}
        onClick={() => void onGo(target)}
      >
        <span>
          {name} <span className="chapter-number">{target.chapter}</span>
        </span>
        <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" className="continue-arrow" />
      </button>
    </nav>
  );
}
