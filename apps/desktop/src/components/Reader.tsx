import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Headphones,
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
import { verseLink } from "../address";
import { wayToShare } from "../api";
import { useAppearance } from "../appearance";
import { useChapterAbout } from "../chapterAbout";
import { useCompact } from "../compact";
import { excerptKey, useExcerpts } from "../excerpts";
import { glide, topWithin, useKeyboardScroll } from "../motion";
import { chapterBook, neighbours } from "../navigation";
import { useNotes } from "../notes";
import { countedIn, planInfo, stepFrom, usePlans } from "../plans";
import { sectionOf } from "../sections";
import { useVerseSelection, versesAsText, versesIn } from "../selection";
import { useSpeech } from "../speech";
import { useReader } from "../store";
import { useStudy } from "../study";
import type { Book, Chapter, ChapterMarks, Colour, Location, ModuleInfo, Place } from "../types";
import { useIsLead, usePane, useTextTab, useView } from "../workspace/pane";
import { registerCommand } from "../workspace/registry";
import { firstVerseInView, keepPlace, linkScroller } from "../workspace/scrolling";
import { measureOf } from "../workspace/width";
import { AppearanceMenu } from "./AppearanceMenu";
import { ChapterAbout } from "./ChapterAbout";
import { ChapterText, type Markup } from "./ChapterText";
import { useDock } from "./Dock";
import { sectionColour } from "./HomePage";
import { PaneRoot } from "./PaneRoot";
import { ReadAloudBar, ReadAloudButton, useReadAloud } from "./ReadAloud";
import { behindBar, SelectionBar } from "./SelectionBar";
import { StudyButton } from "./StudyTools";
import { TranslationMenu } from "./TranslationMenu";
import { usePicture } from "./VersePicture";
import { WidthHandles } from "./WidthHandles";

const NO_HIGHLIGHTS: Readonly<Record<number, Colour>> = {};
const NO_MARKS: ChapterMarks = { read: false, favourite: false, favourite_verses: [] };

/** `16`, or `16–18` for a range. */
const verseLabel = (from: number, to: number) => (from === to ? `${from}` : `${from}\u2013${to}`);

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
  const mine = useNotes(
    (state) => state.places[place] ?? (state.chapter?.place === place ? state.chapter : null),
  );
  const page = useRef<HTMLElement>(null);
  const { selection, marked, pickVerse, clear, press, measure } = useVerseSelection(page, place);
  const speaking = useSpeech((state) =>
    state.place?.book === location.book && state.place.chapter === location.chapter
      ? state.verse
      : null,
  );
  // With panes side by side, the keys and read aloud belong to the one being read.
  const leading = useRef(lead);
  leading.current = lead;

  // Read aloud from the verse picked, or from the first verse on screen.
  const readAloud = () => {
    const from = marked?.from ?? firstVerseInView(scroller.current) ?? undefined;
    clear();
    useSpeech.getState().start(from);
  };
  useReadAloud(scroller, speaking, readAloud, lead);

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
  const reader = useRef(readAloud);
  reader.current = readAloud;
  // The window's bar reads the leading pane aloud.
  useEffect(() => {
    if (!lead) return;
    return registerCommand({
      id: "read-aloud",
      title: "Read aloud",
      words: "listen speech voice",
      icon: Headphones,
      when: () => useSpeech.getState().available,
      run: () => reader.current(),
    });
  }, [lead]);

  // The reader's own notes and highlights for the chapter come with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: loaded again only for a new place
  useEffect(() => {
    void loadNotes(location, lead);
  }, [place, lead, loadNotes]);

  const highlights = mine?.highlights ?? NO_HIGHLIGHTS;
  const marks = mine?.marks ?? NO_MARKS;
  const favourites = useMemo(() => new Set(marks.favourite_verses), [marks.favourite_verses]);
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
      favourites,
      speaking,
      onVerse: pickVerse,
      onNote: (id) => useNotes.getState().show(id),
    };
  }, [mine, highlights, favourites, marked, pickVerse, speaking, location.chapter]);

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

  const share = wayToShare();
  /** Selected verses to pass on: their reference, and it over their text. */
  const selected = ({ from, to }: { from: number; to: number }) => {
    const reference = `${name} ${location.chapter}:${verseLabel(from, to)}`;
    const verses = reading.status === "ready" ? reading.chapter.verses : [];
    return { reference, text: versesAsText(verses, from, to, reference) };
  };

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
              next={next}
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
          favourite={allFavourite(favourites, selection.from, selection.to)}
          onFavourite={() => {
            const favourite = !allFavourite(favourites, selection.from, selection.to);
            void useNotes
              .getState()
              .setFavourite(location, selection.from, selection.to, favourite);
            clear();
          }}
          onCopy={() => {
            void navigator.clipboard?.writeText(selected(selection).text);
            clear();
          }}
          onPicture={() => {
            usePicture.getState().show({
              ...location,
              reference: selected(selection).reference,
              translation: info.name,
              verses: versesIn(reading.chapter.verses, selection.from, selection.to),
            });
            clear();
          }}
          onShare={
            share === null
              ? undefined
              : () => {
                  const { reference, text } = selected(selection);
                  const url = verseLink(info, books, location, selection.from);
                  // Turned back from the system's sheet: nothing was sent, and nothing is wrong.
                  share({ title: reference, text, ...(url && { url }) }).catch(() => {});
                  clear();
                }
          }
        />
      )}
    </PaneRoot>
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

function allFavourite(favourites: ReadonlySet<number>, from: number, to: number) {
  for (let verse = from; verse <= to; verse++) {
    if (!favourites.has(verse)) return false;
  }
  return true;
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

/**
 * The foot of a chapter, like the colophon of a printed one: a rule, one tap to mark it read, a
 * mark for every chapter of the book, and the way on, which names the next chapter the way a
 * title does and starts on its first words, in the colour of its part of the Bible.
 */
function ChapterEnd({
  here,
  read,
  next: following,
  books,
  module,
  language,
  onGo,
}: {
  here: Location;
  read: boolean;
  next: Location | null;
  books: readonly Book[];
  module: string;
  language: string;
  onGo: (location: Location) => Promise<void>;
}) {
  const name = (target: Location) => chapterBook(books, target.book);
  const book = books.find((candidate) => candidate.code === here.book);
  const { read: record, plan: followed } = useNotes((state) => state.progress);
  const since = followed?.since ?? null;
  // The plan's way on, where it is the plan's reading that ends here.
  const active = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : null,
  );
  const plan = usePlans(followed === null ? null : active)?.find(
    (candidate) => candidate.id === followed?.plan,
  );
  const step =
    plan === undefined || followed === null
      ? null
      : stepFrom(plan, countedIn(followed, record), here);
  const planned = step?.next ?? null;
  const plannedBook = books.find((candidate) => candidate.code === planned?.book);
  const next = plannedBook === undefined ? following : planned;
  const nextBook =
    next === null ? undefined : books.find((candidate) => candidate.code === next.book);
  const elsewhere = next?.book !== following?.book || next?.chapter !== following?.chapter;
  const planName = planInfo(plan?.id ?? "")?.name ?? "Reading plan";
  // The mark for this chapter grows in only when the reader marks it, not each time it opens.
  const [marked, setMarked] = useState(false);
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
          onClick={() => {
            const now = again || !read;
            setMarked(now);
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
        <div
          className="chapter-marks"
          aria-hidden="true"
          style={{ gap: chapters.length > 60 ? 1 : chapters.length > 30 ? 2 : 3 }}
        >
          {chapters.map((chapter) => (
            <span
              key={chapter}
              data-read={readInBook.has(chapter) ? "" : undefined}
              data-here={chapter === here.chapter ? "" : undefined}
              data-fresh={chapter === here.chapter && marked ? "" : undefined}
            />
          ))}
        </div>
      )}
      {book === undefined ? null : (
        <p className="chapter-tally">
          {tally} of {chapters.length} read in {book.name}
        </p>
      )}
      {step?.dayRead ? (
        <p className="chapter-tally">
          {planName}: {step.day + 1 === plan?.days.length ? "every day" : `day ${step.day + 1}`} is
          read
        </p>
      ) : null}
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
