import { ArrowRight, NotebookPen, Star } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { excerptKey, useExcerpts } from "../excerpts";
import { useKeyboardScroll } from "../motion";
import { chapterBook, neighbours } from "../navigation";
import { useNotes } from "../notes";
import { FIRST_STEPS, usePlans } from "../plans";
import { type FavouritePassage, favouritePassages, localDate, progressOf } from "../progress";
import { type Section, sectionOf } from "../sections";
import { START, useReader } from "../store";
import { openNotes } from "../study";
import type { Book, Location, ModuleInfo, Note, Place } from "../types";
import { useIsLead, usePane, useView } from "../workspace/pane";
import { FilmShelf } from "./FilmShelf";
import { Milestones } from "./Milestones";
import { passageName, when } from "./NotesPanel";
import { PageBar } from "./PageBar";
import { PaneRoot } from "./PaneRoot";
import { Print } from "./Print";
import { ReadsAloud } from "./ReadAloud";
import { FirstSteps, PlanCard, PlanChooser } from "./ReadingPlan";
import { RecallPanel } from "./Recall";

/** How many favourites and notes the home screen shows before "show all". */
const SHOWN = 5;

export const sectionColour = (section: Section) =>
  ({ "--accent-h": section.hue, "--accent-c": section.chroma }) as CSSProperties;

const count = new Intl.NumberFormat("en-GB");
const longDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** The strip of the whole Bible: a mark for every chapter, so many to a row. */
const PER_ROW = 120;
const MARK = 2;
const STEP = 3;
const MARK_HEIGHT = 11;
const ROW = 15;

/** Where the app opens: the way back into the text, and what the reader has done with it. */
export function HomePage({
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
  const leading = useRef(lead);
  leading.current = lead;
  const record = useNotes((state) => state.progress);
  const loadProgress = useNotes((state) => state.loadProgress);
  const notes = useNotes((state) => state.all);
  const loadAll = useNotes((state) => state.loadAll);
  const [now] = useState(() => Date.now());
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  useKeyboardScroll(scroller, leading);

  useEffect(() => {
    void loadProgress();
    void loadAll("");
  }, [loadProgress, loadAll]);

  const progress = useMemo(() => progressOf(books, record.read, now), [books, record.read, now]);
  const favourites = useMemo(() => favouritePassages(record.favourites), [record.favourites]);
  const plans = usePlans(info.id);
  const today = localDate(now);
  const followed = record.plan;
  const plan =
    followed === null ? undefined : plans?.find((candidate) => candidate.id === followed.plan);
  const newcomer =
    record.loaded &&
    followed === null &&
    record.read.length === 0 &&
    plans?.some((candidate) => candidate.id === FIRST_STEPS) === true;

  return (
    <PaneRoot docked={pane.docked} lead={lead} label="Home" className="pane" scrolled={scrolled}>
      {strip ?? (
        <PageBar info={info}>
          <span className="font-medium text-ink">Home</span>
        </PageBar>
      )}
      <div
        ref={scroller}
        className="scroller"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 8)}
      >
        <div className="home chapter-enter">
          <header className="home-head">
            <h1 className="sr-only">Home</h1>
            <p className="home-date caps">{longDate.format(now)}</p>
          </header>

          <div className="home-today" data-plan={plan === undefined && !newcomer ? undefined : ""}>
            <ContinueCard info={info} books={books} read={record.read} />
            {newcomer ? <FirstSteps today={today} /> : null}
            {plan === undefined || record.plan === null ? null : (
              <PlanCard
                books={books}
                plan={plan}
                followed={record.plan}
                read={record.read}
                today={today}
              />
            )}
          </div>

          <FilmShelf books={books} />

          <div className="home-grid">
            <section aria-labelledby="home-progress" className="home-panel">
              <h2 id="home-progress" className="home-heading">
                Your reading
              </h2>
              <div className="home-figures">
                <Figure
                  value={count.format(progress.all.read)}
                  label={`of ${count.format(progress.all.total)} chapters read`}
                />
                <Figure
                  value={String(progress.streak)}
                  label={progress.streak === 1 ? "day in a row" : "days in a row"}
                />
                <Figure
                  value={String(progress.days)}
                  label={progress.days === 1 ? "day of reading" : "days of reading"}
                />
              </div>
              <BibleStrip books={books} read={record.read} done={progress.all.read} />
              <WeekLine week={progress.week} />
              <ul className="home-sections" aria-label="Chapters read in each part of the Bible">
                {progress.sections.map((tally) => (
                  <li key={tally.section.id} className="tint" style={sectionColour(tally.section)}>
                    <span className="home-section-name">{tally.section.label}</span>
                    <span className="meter" aria-hidden="true">
                      <span style={{ width: `${(tally.read / tally.total) * 100}%` }} />
                    </span>
                    <span className="home-section-count">
                      {tally.read}
                      <span className="text-faint"> / {tally.total}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Milestones books={books} read={record.read} />
            </section>

            <div className="home-column">
              <FavouriteList info={info} books={books} passages={favourites} />
              <RecentNotes books={books} notes={notes.notes} loaded={notes.loaded} />
            </div>
          </div>

          {record.loaded && record.read.length + record.favourites.length > 0 ? (
            <RecallPanel
              info={info}
              books={books}
              read={record.read}
              favourites={record.favourites}
            />
          ) : null}

          {record.loaded ? (
            <PlanChooser
              books={books}
              plans={plans}
              followed={record.plan}
              read={record.read}
              today={today}
            />
          ) : null}
        </div>
      </div>
    </PaneRoot>
  );
}

/**
 * Every chapter of the Bible as a mark, in order, the ones read in the colour of their part of
 * the Bible: what has been read, and where, at a glance.
 */
function BibleStrip({
  books,
  read,
  done,
}: {
  books: readonly Book[];
  read: readonly { book: string; chapter: number }[];
  done: number;
}) {
  const strip = useMemo(() => {
    const isRead = new Set(read.map((entry) => `${entry.book} ${entry.chapter}`));
    const parts = new Map<string, { section: Section; path: string }>();
    let unread = "";
    let at = 0;
    for (const book of books) {
      const section = sectionOf(book);
      for (const chapter of book.chapters) {
        const mark = `M${(at % PER_ROW) * STEP} ${Math.floor(at / PER_ROW) * ROW}h${MARK}v${MARK_HEIGHT}h-${MARK}z`;
        if (isRead.has(`${book.code} ${chapter}`)) {
          const part = parts.get(section.id) ?? { section, path: "" };
          part.path += mark;
          parts.set(section.id, part);
        } else {
          unread += mark;
        }
        at += 1;
      }
    }
    return { parts: [...parts.values()], unread, chapters: at };
  }, [books, read]);
  const rows = Math.ceil(strip.chapters / PER_ROW);
  if (strip.chapters === 0) return null;
  return (
    <svg
      className="bible-strip"
      viewBox={`0 0 ${PER_ROW * STEP - (STEP - MARK)} ${rows * ROW - (ROW - MARK_HEIGHT)}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`${count.format(done)} of ${count.format(strip.chapters)} chapters read, each in the colour of its part of the Bible`}
    >
      <path d={strip.unread} className="bible-strip-unread" />
      {strip.parts.map(({ section, path }) => (
        <path
          key={section.id}
          d={path}
          className="tint bible-strip-read"
          style={sectionColour(section)}
        />
      ))}
    </svg>
  );
}

/** What the last seven days came to, said plainly; nothing when nothing was read. */
function WeekLine({ week }: { week: readonly { date: string; count: number }[] }) {
  const chapters = week.reduce((sum, day) => sum + day.count, 0);
  const days = week.filter((day) => day.count > 0).length;
  if (chapters === 0) return null;
  return (
    <p className="home-week-line">
      The last seven days: {chapters} {chapters === 1 ? "chapter" : "chapters"}, on {days}{" "}
      {days === 1 ? "day" : "days"}.
    </p>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <p className="home-figure">
      <span className="home-figure-value">{value}</span>
      <span className="home-figure-label">{label}</span>
    </p>
  );
}

/**
 * The way back into the text. A chapter already marked read sends the reader on to the next.
 */
function ContinueCard({
  info,
  books,
  read,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  read: readonly { book: string; chapter: number }[];
}) {
  const reading = useView("reading");
  const goTo = usePaneGoTo();
  const stopped = reading.location;
  const done = read.some(
    (entry) => entry.book === stopped.book && entry.chapter === stopped.chapter,
  );
  const next = neighbours(books, stopped).next;
  const target: Location = done && next !== null ? next : stopped;
  // Where the app opens the first time is no place to continue from.
  const untouched =
    read.length === 0 && stopped.book === START.book && stopped.chapter === START.chapter;
  const [label, go] =
    target !== stopped
      ? ["Read on", "Read on"]
      : untouched
        ? ["Start reading", "Start reading"]
        : ["Continue reading", "Continue"];
  const book = books.find((candidate) => candidate.code === target.book);
  const opening = useExcerpts(
    [{ book: target.book, chapter: target.chapter, from: 1, to: 1 }],
    info.id,
  ).get(excerptKey({ book: target.book, chapter: target.chapter, from: 1, to: 1 }));
  if (book === undefined) return null;
  const section = sectionOf(book);
  const name = chapterBook(books, book.code);
  const inBook = new Set(read.filter((entry) => entry.book === book.code).map((e) => e.chapter));
  const readHere = book.chapters.filter((chapter) => inBook.has(chapter)).length;

  return (
    <button
      type="button"
      className="home-continue tint"
      style={sectionColour(section)}
      onClick={() => void goTo(target)}
      aria-label={`${label}: ${name} ${target.chapter}`}
    >
      <ReadsAloud {...target} />
      <span className="home-continue-label caps">
        {label} · {section.label}
      </span>
      <span className="home-continue-title">{name}</span>
      <span className="home-continue-numeral" aria-hidden="true">
        {target.chapter}
      </span>
      <Print book={book.code} className="home-print" />
      <span className="home-continue-text" lang={info.language}>
        {opening ?? "\u00a0"}
      </span>
      <span className="home-continue-foot">
        <span className="meter" aria-hidden="true">
          <span style={{ width: `${(readHere / book.chapters.length) * 100}%` }} />
        </span>
        <span>
          {readHere} of {book.chapters.length} {book.chapters.length === 1 ? "chapter" : "chapters"}{" "}
          read
        </span>
      </span>
      <span className="home-continue-go">
        {go}
        <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" />
      </span>
    </button>
  );
}

function favouriteName(books: readonly Book[], passage: FavouritePassage) {
  const name = `${chapterBook(books, passage.book)} ${passage.chapter}`;
  if (passage.from === null) return name;
  return passage.to === passage.from || passage.to === null
    ? `${name}:${passage.from}`
    : `${name}:${passage.from}\u2013${passage.to}`;
}

export function FavouriteList({
  info,
  books,
  passages,
  title = "Favourites",
  empty = "Star a verse from the bar that appears when you select it, or a whole chapter from the star beside its title. Your favourites gather here.",
}: {
  info: ModuleInfo;
  books: readonly Book[];
  passages: readonly FavouritePassage[];
  title?: string;
  empty?: string | null;
}) {
  const goTo = usePaneGoTo();
  const [all, setAll] = useState(false);
  const shown = all ? passages : passages.slice(0, SHOWN);
  const texts = useExcerpts(shown, info.id);
  if (passages.length === 0 && empty === null) return null;

  return (
    <section aria-label={title} className="home-panel">
      <h2 className="home-heading">
        {title}
        {passages.length > 0 ? <span className="home-count">{passages.length}</span> : null}
      </h2>
      {passages.length === 0 ? (
        <p className="home-empty">
          <Star size={15} strokeWidth={1.75} aria-hidden="true" />
          {empty}
        </p>
      ) : (
        <ul className="home-list">
          {shown.map((passage) => {
            const book = books.find((candidate) => candidate.code === passage.book);
            return (
              <li key={excerptKey(passage)}>
                <button
                  type="button"
                  className="home-row tint"
                  style={book === undefined ? undefined : sectionColour(sectionOf(book))}
                  onClick={() =>
                    void goTo(
                      passage.from === null
                        ? { book: passage.book, chapter: passage.chapter }
                        : {
                            book: passage.book,
                            chapter: passage.chapter,
                            verse: passage.from,
                            to: passage.to ?? passage.from,
                          },
                    )
                  }
                >
                  <span className="home-row-title">
                    <span
                      aria-hidden="true"
                      className="size-[6px] flex-none rounded-full bg-accent"
                    />
                    {favouriteName(books, passage)}
                    {passage.from === null ? (
                      <span className="home-row-meta">Whole chapter</span>
                    ) : null}
                  </span>
                  <span className="home-row-text" lang={info.language}>
                    {texts.get(excerptKey(passage)) ?? "\u00a0"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {passages.length > SHOWN ? (
        <button type="button" className="home-more" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${passages.length}`}
        </button>
      ) : null}
    </section>
  );
}

/** Goes to a place in the pane this is in. */
export function usePaneGoTo(): (place: Place) => Promise<void> {
  const { id } = usePane();
  return (place) => useReader.getState().goTo(place, true, id);
}

/** Opens a note where it belongs: beside its verses, or in the list of all notes. */
export function openNote(note: Note) {
  const notes = useNotes.getState();
  if (note.passage === null) {
    openNotes();
    notes.setView("all");
    void notes.edit(note);
    return;
  }
  const { book, chapter, verse, end_chapter: endChapter, end_verse: endVerse } = note.passage;
  void useReader
    .getState()
    .goTo({ book, chapter, verse, ...(endChapter === chapter ? { to: endVerse } : {}) });
  notes.show(note.id);
}

export function RecentNotes({
  books,
  notes,
  loaded,
  title = "Recent notes",
}: {
  books: readonly Book[];
  notes: readonly Note[];
  loaded: boolean;
  title?: string;
}) {
  const shown = notes.slice(0, SHOWN);
  return (
    <section aria-label={title} className="home-panel">
      <h2 className="home-heading">
        {title}
        {notes.length > 0 ? <span className="home-count">{notes.length}</span> : null}
      </h2>
      {!loaded ? null : notes.length === 0 ? (
        <p className="home-empty">
          <NotebookPen size={15} strokeWidth={1.75} aria-hidden="true" />
          Select verses and choose Note to write about them. Your notes gather here.
        </p>
      ) : (
        <ul className="home-list">
          {shown.map((note) => {
            const heading = note.title?.trim() || note.body.trim().split("\n")[0] || "Empty note";
            return (
              <li key={note.id}>
                <button type="button" className="home-row" onClick={() => openNote(note)}>
                  <span className="home-row-title">
                    <span className="truncate">{heading}</span>
                    <span className="home-row-meta">{when(note.updated)}</span>
                  </span>
                  <span className="home-row-text home-row-sans">
                    {note.passage === null ? "Study note" : passageName(books, note.passage)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {notes.length > SHOWN ? (
        <button
          type="button"
          className="home-more"
          onClick={() => {
            openNotes();
            useNotes.getState().setView("all");
          }}
        >
          All notes
        </button>
      ) : null}
    </section>
  );
}
