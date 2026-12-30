import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  PanelLeft,
  Star,
} from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppearance } from "../appearance";
import { useChapterAbout } from "../chapterAbout";
import { useCompact } from "../compact";
import { excerptKey, useExcerpts } from "../excerpts";
import { openQuestion, questionsOf } from "../learn";
import { glide, topWithin, useKeyboardScroll } from "../motion";
import { chapterBook, neighbours } from "../navigation";
import { useMarked, useNotes } from "../notes";
import { sectionOf } from "../sections";
import { useVerseSelection } from "../selection";
import { useSpeech, watch } from "../speech";
import { useReader } from "../store";
import { useStudy } from "../study";
import type { Book, Chapter, Location, ModuleInfo, Place } from "../types";
import { useWayOn } from "../wayOn";
import { useIsLead, usePane, useTextTab, useView } from "../workspace/pane";
import { firstVerseInView, keepPlace, linkScroller } from "../workspace/scrolling";
import { measureOf } from "../workspace/width";
import { AppearanceMenu } from "./AppearanceMenu";
import { ChapterAbout } from "./ChapterAbout";
import { ChapterText, type Markup } from "./ChapterText";
import { useDock } from "./Dock";
import { useFilms } from "./FilmShelf";
import { ChapterMarks, useFinished } from "./Finished";
import { sectionColour } from "./HomePage";
import { PaneRoot } from "./PaneRoot";
import { ReadAloudBar, ReadAloudButton, useReadAloud, useReadAloudCommand } from "./ReadAloud";
import { behindBar } from "./SelectionBar";
import { StudyButton } from "./StudyTools";
import { TranslationMenu } from "./TranslationMenu";
import { VerseBar } from "./VerseBar";
import { WidthHandles } from "./WidthHandles";

export function Reader({
  info,
  books,
  strip,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  /** In the workspace: the pane's tab strip, in place of the page's own bar. */
  strip?: ReactNode;
}) {
  const pane = usePane();
  const lead = useIsLead();
  const reading = useView("reading");
  const focus = useView("focus");
  const tab = useTextTab();
  const goTo = useCallback(
    (place: Place) => useReader.getState().goTo(place, true, pane.id),
    [pane.id],
  );
  const scroller = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // On a phone the dock folds as the reader reads on down, and says how far through they are.
  const compact = useCompact();
  const { location } = reading;
  const name = chapterBook(books, location.book);
  const place = `${location.book} ${location.chapter}`;
  const { previous, next } = neighbours(books, location);
  // What is said about the chapter above its first verse. The text waits the moment it takes to
  // find, so a verse jumped to is placed with the block already above it.
  const about = useChapterAbout(location.book, location.chapter, info.language);
  const ready = reading.status === "ready" && about !== undefined;
  const defaultLayout = useAppearance((state) => state.layout);
  const layout = tab?.layout ?? defaultLayout;
  const redLetters = useAppearance((state) => state.wordsOfJesus === "red");
  const spoken = useMemo(
    () => reading.status === "ready" && speaksInRed(reading.chapter),
    [reading],
  );
  const loadNotes = useNotes((state) => state.loadChapter);
  const { highlights, marks, favourites, noted } = useMarked(location);
  const page = useRef<HTMLElement>(null);
  const { selection, marked, pickVerse, pickRun, clear, press, measure } = useVerseSelection(
    page,
    place,
  );
  const speaking = useSpeech((state) =>
    state.place?.book === location.book && state.place.chapter === location.chapter
      ? state.verse
      : null,
  );
  // With panes side by side, the keys and read aloud belong to the one being read.
  const leading = useRef(lead);
  leading.current = lead;

  const film = useFilms().find(
    ({ book, chapter }) => book === location.book && chapter === location.chapter,
  );

  // Read aloud from the verse picked, or from the first verse on screen.
  const readAloud = () => {
    const from = marked?.from ?? firstVerseInView(scroller.current) ?? undefined;
    clear();
    useSpeech.getState().start(from);
  };
  useReadAloud(scroller, speaking, readAloud, lead);
  useReadAloudCommand(readAloud, lead);

  // On a touch screen the bar lies over the foot of the text, and so over a verse picked there.
  useLayoutEffect(() => {
    const box = scroller.current;
    const bar = document.querySelector<HTMLElement>(".selection-bar[data-docked]");
    const verses = selection?.byText === false ? measure() : null;
    if (box === null || bar === null || verses === null) return;
    // Its place at rest: it is still rising.
    const by = behindBar(verses, bar.offsetTop);
    if (by > 0) glide(box, box.scrollTop + by);
  }, [selection, measure]);

  // The study tools turn to the verse picked in the text being read.
  const picked = lead ? (selection?.from ?? null) : null;
  const { book: atBook, chapter: atChapter } = reading.location;
  useEffect(() => {
    if (picked === null) return;
    useStudy.setState({ picked: { book: atBook, chapter: atChapter, verse: picked } });
    return () => useStudy.setState({ picked: null });
  }, [picked, atBook, atChapter]);

  // The reader's own notes and highlights for the chapter come with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: loaded again only for a new place
  useEffect(() => {
    void loadNotes(location, lead);
  }, [place, lead, loadNotes]);

  const markup = useMemo<Markup>(() => {
    return {
      highlights,
      selected: marked !== null && !marked.byText ? marked : null,
      noted,
      favourites,
      speaking,
      onVerse: pickVerse,
      onRun: pickRun,
      onNote: (id) => useNotes.getState().show(id),
    };
  }, [noted, highlights, favourites, marked, pickVerse, pickRun, speaking]);

  // A chapter arrives from the side it lies on: later ones from the right, earlier ones from
  // the left. Where the reader came from is kept until the place changes again.
  const order = books.findIndex((book) => book.code === location.book) * 1000 + location.chapter;
  const [arrival, setArrival] = useState({ place, order, from: "start" });
  if (arrival.place !== place) {
    setArrival({ place, order, from: order > arrival.order ? "forward" : "back" });
  }

  // A new chapter starts at the top. Before it is drawn, so it never shows at the old place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only for a new place
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
    setScrolled(false);
  }, [place]);

  // A verse jumped to is brought to the upper part of the page: at once in a chapter that has
  // just opened, so it is drawn already in place, and with a glide in one already being read.
  const shown = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!ready) return;
    const wasShown = shown.current === place;
    shown.current = place;
    const box = scroller.current;
    if (focus === null || `${focus.book} ${focus.chapter}` !== place || box === null) return;
    const verse = box.querySelector(`[data-verse="${focus.from}"]`);
    if (verse === null) return;
    const top = Math.max(0, topWithin(verse, box) - Math.max(96, box.clientHeight * 0.22));
    if (wasShown) glide(box, top);
    else box.scrollTop = top;
  }, [ready, place, focus]);

  // Before it is drawn, after a verse gone to has been brought into sight.
  const what = `${place}:${focus?.from ?? ""}`;
  useLayoutEffect(() => {
    if (!ready || scroller.current === null || page.current === null) return;
    return keepPlace(scroller.current, page.current, what);
  }, [ready, what]);

  useKeyboardScroll(scroller, leading);

  // Linked panes showing the same chapter scroll together.
  useEffect(() => {
    const box = scroller.current;
    if (!pane.docked || box === null) return;
    return linkScroller(pane.id, box);
  }, [pane.docked, pane.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!leading.current) return;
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

  // A pane that is not being read wears the colour of its own part of the Bible.
  const own = lead ? null : sectionOf({ code: location.book });
  const style = {
    ...(tab === null ? {} : { "--measure": measureOf(tab.width) }),
    ...(own === null ? {} : { "--accent-h": own.hue, "--accent-c": own.chroma }),
  } as CSSProperties;

  return (
    <PaneRoot
      docked={pane.docked}
      lead={lead}
      label={`${name} ${location.chapter}`}
      className={own === null ? "pane" : "pane tint"}
      style={style}
      scrolled={scrolled}
    >
      {strip ?? (
        <TopBar
          info={info}
          books={books}
          location={location}
          previous={previous}
          next={next}
          onGo={goTo}
          onReadAloud={readAloud}
        />
      )}
      <div
        ref={scroller}
        className="scroller"
        onScroll={(event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          setScrolled(scrollTop > 8);
          if (compact && lead) useDock.getState().scrolled(scrollTop, scrollHeight, clientHeight);
        }}
      >
        <article
          ref={page}
          className="page"
          lang={info.language}
          data-from={arrival.from}
          // A right-click keeps the verses picked: the menu it opens acts on them.
          onPointerDown={(event) => event.button === 0 && press(event.target)}
        >
          <div key={`title ${place}`} className="chapter-head chapter-enter">
            <h1 className="chapter-title">
              {name} <span className="chapter-number">{location.chapter}</span>
            </h1>
            <button
              type="button"
              className="title-star"
              aria-pressed={marks.favourite}
              aria-label={
                marks.favourite
                  ? `Remove ${name} ${location.chapter} from favourites`
                  : `Add ${name} ${location.chapter} to favourites`
              }
              title={marks.favourite ? "Remove from favourites" : "Add to favourites"}
              onClick={() =>
                void useNotes.getState().setFavourite(location, null, null, !marks.favourite)
              }
            >
              <Star size={19} strokeWidth={1.6} aria-hidden="true" />
            </button>
            {film === undefined ? null : (
              <button type="button" className="chapter-watch" onClick={() => void watch(location)}>
                <Clapperboard size={15} strokeWidth={1.75} aria-hidden="true" />
                Watch this chapter
                <span className="text-faint">{film.minutes} min</span>
              </button>
            )}
          </div>

          {reading.status === "loading" ? (
            <p className="quiet-loading text-faint">Loading…</p>
          ) : reading.status === "error" ? (
            <div role="alert" className="text-[14px] text-muted">
              <p className="font-medium text-ink">
                {name} {location.chapter} could not be shown.
              </p>
              <p className="mt-1">{reading.message}</p>
            </div>
          ) : !ready ? null : (
            <div key={`text ${place}`} className="chapter-enter-late">
              {spoken && redLetters ? (
                <p className="chapter-key">
                  The <span className="mark-words-of-jesus">words of Jesus</span> are in red.
                </p>
              ) : null}
              {about == null ? null : (
                <ChapterAbout
                  about={about}
                  chapter={{ book: location.book, chapter: location.chapter }}
                  onGo={(at) => void goTo(at)}
                />
              )}
              <ChapterText
                verses={reading.chapter.verses}
                layout={layout}
                focus={focus !== null && `${focus.book} ${focus.chapter}` === place ? focus : null}
                markup={markup}
                place={location}
                module={info.id}
              />
            </div>
          )}

          {!ready ? null : (
            <ChapterEnd
              key={`end ${place}`}
              here={location}
              read={marks.read}
              books={books}
              module={info.id}
              language={info.language}
              onGo={goTo}
            />
          )}
        </article>
      </div>
      {pane.docked && tab !== null ? <WidthHandles pane={pane.id} width={tab.width} /> : null}
      {lead ? <ReadAloudBar books={books} /> : null}
      {selection === null || reading.status !== "ready" ? null : (
        <VerseBar
          selection={selection}
          page={page}
          measure={measure}
          clear={clear}
          chapter={reading.chapter}
          highlights={highlights}
          favourites={favourites}
          info={info}
          books={books}
        />
      )}
    </PaneRoot>
  );
}

const NO_MODULES: readonly ModuleInfo[] = [];

function TopBar({
  info,
  books,
  location,
  previous,
  next,
  onGo,
  onReadAloud,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  location: Location;
  previous: Location | null;
  next: Location | null;
  onGo: (location: Location) => Promise<void>;
  /** Starts reading the chapter aloud. */
  onReadAloud: () => void;
}) {
  const sidebarOpen = useReader((state) => state.sidebarOpen);
  const modules = useReader((state) =>
    state.library.status === "ready" ? state.library.modules : NO_MODULES,
  );
  const toggleSidebar = useReader((state) => state.toggleSidebar);
  const setPaletteOpen = useReader((state) => state.setPaletteOpen);
  const book = books.find((candidate) => candidate.code === location.book);
  const label = (target: Location) => `${chapterBook(books, target.book)} ${target.chapter}`;
  const compact = useCompact();

  // On a phone the place, the book list and the study tools are in the dock, and a swipe across
  // the text turns the chapter: the bar keeps reading aloud, the translation and the look.
  if (compact) {
    return (
      <header className="topbar">
        <ReadAloudButton onStart={onReadAloud} />
        <div className="ml-auto flex flex-none items-center gap-0.5">
          <TranslationMenu info={info} modules={modules} />
          <AppearanceMenu />
        </div>
      </header>
    );
  }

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
        aria-label={`Go to another place. Now reading ${chapterBook(books, location.book)} ${location.chapter}`}
        className="ml-1 flex h-7 min-w-0 items-center gap-2 rounded-md px-2 text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
        {book === undefined ? null : (
          <>
            <span className="topbar-section truncate">{sectionOf(book).label}</span>
            <ChevronRight
              size={12}
              strokeWidth={2}
              aria-hidden="true"
              className="topbar-section flex-none text-faint"
            />
          </>
        )}
        <span className="truncate font-medium text-ink">
          {chapterBook(books, location.book)} {location.chapter}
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
        <ReadAloudButton onStart={onReadAloud} />
        <StudyButton />
        <AppearanceMenu />
      </div>
    </header>
  );
}

/** A short tap on a phone that has one to give, as the chapter is marked. */
const TAP = 12;

/**
 * The foot of a chapter, like the colophon of a printed one: a rule, one tap to mark it read, a
 * mark for every chapter of the book, and the way on, which names the next chapter the way a
 * title does and starts on its first words, in the colour of its part of the Bible. A chapter
 * just marked is given its moment over the text (Finished.tsx).
 */
function ChapterEnd({
  here,
  read,
  books,
  module,
  language,
  onGo,
}: {
  here: Location;
  read: boolean;
  books: readonly Book[];
  module: string;
  language: string;
  onGo: (location: Location) => Promise<void>;
}) {
  const name = (target: Location) => chapterBook(books, target.book);
  const book = books.find((candidate) => candidate.code === here.book);
  const { read: record, plan: followed, loaded } = useNotes((state) => state.progress);
  const since = followed?.since ?? null;
  // The plan's way on, where it is the plan's reading that ends here.
  const { next, elsewhere, planName, step, lastDay } = useWayOn(books, here);
  const nextBook =
    next === null ? undefined : books.find((candidate) => candidate.code === next.book);
  // The mark for this chapter grows in only when the reader marks it, not each time it opens.
  const [marked, setMarked] = useState(false);
  // The reader can turn the moment off.
  const moment = useAppearance((state) => state.moment) === "on";
  // Read before the plan was started again: it counts in the plan once it is read again.
  const readAt = record.find(
    (entry) => entry.book === here.book && entry.chapter === here.chapter,
  )?.read;
  const again = read && !marked && since !== null && readAt !== undefined && readAt < since;
  const readInBook = useMemo(() => {
    const chapters = new Set(
      record.filter((entry) => entry.book === here.book).map((e) => e.chapter),
    );
    if (read) chapters.add(here.chapter);
    else chapters.delete(here.chapter);
    return chapters;
  }, [record, here.book, here.chapter, read]);
  const opening = useExcerpts(
    next === null ? [] : [{ book: next.book, chapter: next.chapter, from: 1, to: 1 }],
    module,
  );
  const openingText =
    next === null
      ? undefined
      : opening.get(excerptKey({ book: next.book, chapter: next.chapter, from: 1, to: 1 }));
  const chapters = book?.chapters ?? [];
  const tally = chapters.filter((chapter) => readInBook.has(chapter)).length;
  const pane = usePane();
  const questions = questionsOf(here.book, here.chapter);

  return (
    <nav aria-label="Chapters" className="chapter-end">
      <div className="chapter-colophon">
        <p className="caps m-0">
          End of {name(here)} {here.chapter}
        </p>
        <button
          type="button"
          className="mark-read"
          aria-pressed={read && !again}
          aria-label={
            again
              ? `${name(here)} ${here.chapter} was read before. Mark it as read again`
              : read
                ? `${name(here)} ${here.chapter} is read. Mark it as not read`
                : `Mark ${name(here)} ${here.chapter} as read`
          }
          onClick={(event) => {
            const now = again || !read;
            setMarked(now);
            // For a chapter newly read: not one unmarked, nor one read before and read again.
            const given = now && !again && moment && loaded;
            // A press of Enter or Space is a click that no pointer made (`detail` 0).
            const keys = event.detail === 0;
            useFinished.setState({ given: given ? { place: here, go: onGo, keys } : null });
            if (given) navigator.vibrate?.(TAP);
            void useNotes.getState().setRead(here, now);
          }}
        >
          <span className="mark-read-box" aria-hidden="true">
            <Check size={13} strokeWidth={2.5} />
          </span>
          {again ? "Read again" : read ? "Read" : "Mark as read"}
        </button>
      </div>
      {chapters.length < 2 ? null : (
        <ChapterMarks chapters={chapters} read={readInBook} here={here.chapter} fresh={marked} />
      )}
      {book === undefined ? null : (
        <p className="chapter-tally">
          {tally} of {chapters.length} read in {book.name}
        </p>
      )}
      {step?.dayRead ? (
        <p className="chapter-tally">
          {planName}: {lastDay ? "every day" : `day ${step.day + 1}`} is read
        </p>
      ) : null}
      {questions.length === 0 ? null : (
        <section className="chapter-questions" aria-label="Questions about this chapter">
          <p className="caps m-0">Learn</p>
          {questions.map((question) => (
            <button
              key={question.id}
              type="button"
              className="chapter-question"
              onClick={() => openQuestion(question, pane.id)}
            >
              {question.asks}
              <ArrowRight
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="flex-none text-accent"
              />
            </button>
          ))}
        </section>
      )}
      {next === null ? null : (
        <button
          type="button"
          className="continue tint"
          style={nextBook === undefined ? undefined : sectionColour(sectionOf(nextBook))}
          aria-label={`Continue to ${name(next)} ${next.chapter}${elsewhere ? `, next in ${planName}` : ""}`}
          onClick={() => void onGo(next)}
        >
          <span className="continue-numeral" aria-hidden="true">
            {next.chapter}
          </span>
          <span className="continue-label caps">Next{elsewhere ? ` · ${planName}` : ""}</span>
          <span className="continue-title">
            {name(next)} {next.chapter}
            <span className="continue-go" aria-hidden="true">
              <ArrowRight size={19} strokeWidth={1.75} />
            </span>
          </span>
          {openingText === undefined ? null : (
            <span className="continue-text" lang={language}>
              {openingText}
            </span>
          )}
        </button>
      )}
    </nav>
  );
}

/** Whether the chapter has words of Jesus marked, which are set in red. */
export function speaksInRed(chapter: Chapter): boolean {
  return chapter.verses.some((verse) =>
    verse.nodes.some((node) => "marks" in node && node.marks?.includes("words_of_jesus")),
  );
}
