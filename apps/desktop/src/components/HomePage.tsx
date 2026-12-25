import { ArrowRight, Clapperboard, Headphones, NotebookPen, Star } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { timesGoneOver } from "../byHeart";
import { excerptKey, useExcerpts } from "../excerpts";
import { filmsIn } from "../film";
import { useKeyboardScroll } from "../motion";
import { offeredFor, useNaturalVoices } from "../naturalVoices";
import { chapterBook } from "../navigation";
import { useNews } from "../news";
import { useNotes } from "../notes";
import { placeName } from "../places";
import { FIRST_STEPS, usePlans } from "../plans";
import { type FavouritePassage, favouritePassages, localDate, progressOf } from "../progress";
import { type Section, sectionOf } from "../sections";
import { useSettings } from "../settings";
import { readAloudAt } from "../speech";
import { homePlace, useReader } from "../store";
import { streakOf } from "../streak";
import { openNotes } from "../study";
import { nextReading } from "../today";
import type { Book, Location, ModuleInfo, Note, Place } from "../types";
import { startFrom, useWelcome } from "../welcome";
import { useIsLead, usePane, useView } from "../workspace/pane";
import { Explore } from "./Explore";
import { FilmShelf, useFilms } from "./FilmShelf";
import { Invite } from "./Invite";
import { LookBackOffer } from "./LookBack";
import { passageName, when } from "./NotesPanel";
import { PageBar } from "./PageBar";
import { PaneRoot } from "./PaneRoot";
import { PrayerList } from "./Prayers";
import { ReadsAloud } from "./ReadAloud";
import { FirstSteps, PlanCard, PlanChooser } from "./ReadingPlan";
import { RecallPanel } from "./Recall";
import { Stats } from "./Stats";
import { Today, TodayRow } from "./Today";

/** How many favourites and notes the home screen shows before "show all". */
const SHOWN = 5;

export const sectionColour = (section: Section) =>
  ({ "--accent-h": section.hue, "--accent-c": section.chroma }) as CSSProperties;

/**
 * Home, the pages around the text: Today, where the app opens, and Watch, Explore, Plans, Stats and
 * Yours beside it. Which of them shows is the pane's page (`homePlace`).
 */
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
  const place = homePlace(useView("page")) ?? "today";
  const stopped = useView("reading").location;
  const record = useNotes((state) => state.progress);
  const loadProgress = useNotes((state) => state.loadProgress);
  const loadAll = useNotes((state) => state.loadAll);
  const [now] = useState(() => Date.now());
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  useKeyboardScroll(scroller, leading);

  useEffect(() => {
    void loadProgress();
    void loadAll("");
  }, [loadProgress, loadAll]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each place opens at its head
  useEffect(() => {
    if (scroller.current !== null) scroller.current.scrollTop = 0;
    setScrolled(false);
  }, [place]);

  const progress = useMemo(() => progressOf(books, record.read, now), [books, record.read, now]);
  const streak = useMemo(
    () => streakOf([...record.read, ...timesGoneOver(record.byHeart)], now),
    [record.read, record.byHeart, now],
  );
  const plans = usePlans(info.id);
  const today = localDate(now);
  const followed = record.plan;
  const plan =
    followed === null ? undefined : plans?.find((candidate) => candidate.id === followed.plan);
  // A plan followed says what is next: until it is there, nothing is said.
  const ready = record.loaded && (followed === null || plans !== null);
  const isNew = useWelcome((state) => state.newcomer);
  const news = useNews((state) => state.news);
  const next = useMemo(
    () =>
      ready
        ? nextReading(
            books,
            startFrom(books, stopped, isNew, record.read.length),
            record.read,
            plan === undefined || followed === null ? null : { plan, followed },
            today,
          )
        : null,
    [ready, books, stopped, isNew, record.read, plan, followed, today],
  );
  // The way in by Mark is offered to a reader who has not said the Bible is known to them.
  const newcomer =
    record.loaded &&
    isNew !== false &&
    followed === null &&
    record.read.length === 0 &&
    plans?.some((candidate) => candidate.id === FIRST_STEPS) === true;
  const name = placeName(place);

  return (
    <PaneRoot docked={pane.docked} lead={lead} label={name} className="pane" scrolled={scrolled}>
      {strip ?? (
        <PageBar info={info}>
          <span className="font-medium text-ink">{name}</span>
        </PageBar>
      )}
      <div
        ref={scroller}
        className="scroller"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 8)}
      >
        <ReadsAloud {...(next?.target ?? stopped)} />
        <div key={place} className="home chapter-enter">
          {place === "today" ? (
            <Today
              info={info}
              books={books}
              now={now}
              today={today}
              streak={streak}
              next={next}
              ready={ready}
            >
              {newcomer ? <FirstSteps today={today} /> : null}
              {/* One thing unasked at a time: the look back waits while what is new is said. */}
              {news === null ? <LookBackOffer books={books} read={record.read} now={now} /> : null}
              {record.loaded && record.read.length + record.favourites.length > 0 ? (
                <RecallPanel
                  info={info}
                  books={books}
                  read={record.read}
                  favourites={record.favourites}
                />
              ) : null}
            </Today>
          ) : place === "watch" ? (
            <Watch info={info} books={books} target={next?.target ?? stopped} />
          ) : place === "plans" ? (
            <>
              <PlaceHead title="Plans" />
              {plan === undefined || followed === null ? null : (
                <PlanCard
                  books={books}
                  plan={plan}
                  followed={followed}
                  read={record.read}
                  today={today}
                />
              )}
              {record.loaded ? (
                <PlanChooser
                  books={books}
                  plans={plans}
                  followed={followed}
                  read={record.read}
                  today={today}
                />
              ) : null}
            </>
          ) : place === "explore" ? (
            <Explore
              info={info}
              books={books}
              today={today}
              read={record.read}
              favourites={record.favourites}
              target={next?.target ?? stopped}
            />
          ) : place === "stats" ? (
            <>
              <PlaceHead title="Stats" />
              <Stats
                info={info}
                books={books}
                progress={progress}
                streak={streak}
                now={now}
                today={today}
                next={next}
              />
            </>
          ) : (
            <Yours info={info} books={books} target={next?.target ?? stopped} />
          )}
        </div>
      </div>
    </PaneRoot>
  );
}

/** What a place is called, large at the head of its page, with what stands beside the name. */
export function PlaceHead({
  title,
  date,
  children,
}: {
  title: string;
  date?: string;
  children?: ReactNode;
}) {
  return (
    <header className="place-head">
      {date === undefined ? null : <p className="home-date caps">{date}</p>}
      <h1 className="place-title">{title}</h1>
      {children}
    </header>
  );
}

/** Watch: the chapters that are films, the finished ones ticked, and the way into hearing one. */
function Watch({
  info,
  books,
  target,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  target: Location;
}) {
  const read = useNotes((state) => state.progress.read);
  const films = useFilms();
  // A translation that has films, where the one being read has none.
  const filmed = useReader((state) =>
    state.library.status !== "ready" || filmsIn(info.id).length > 0
      ? undefined
      : state.library.modules.find((module) => filmsIn(module.id).length > 0),
  );
  const name = `${chapterBook(books, target.book)} ${target.chapter}`;
  const offered = useNaturalVoices((state) => offeredFor(state.packs, info.language) !== null);
  return (
    <>
      <PlaceHead title="Watch" />
      {films.length > 0 ? (
        <FilmShelf books={books} read={read} />
      ) : (
        <section aria-labelledby="home-films" className="home-panel">
          <h2 id="home-films" className="home-heading">
            Chapters to watch
          </h2>
          {filmed !== undefined ? (
            <Invite
              icon={Clapperboard}
              way="Bibles"
              onPress={() => useSettings.getState().show("bibles")}
            >
              The films are of chapters in the {filmed.name} so far.
            </Invite>
          ) : offered ? (
            <Invite
              icon={Clapperboard}
              way="Voices"
              onPress={() => useSettings.getState().show("aloud")}
            >
              A chapter that is a story can be watched as a film, once one of Sinai’s natural voices
              is here to read it.
            </Invite>
          ) : (
            // No natural voice can be had here, as on the web: a way to the voices would lead
            // nowhere, so there is none.
            <Invite icon={Clapperboard}>
              A chapter that is a story can be watched as a film in the Sinai app, where its natural
              voices read it.
            </Invite>
          )}
        </section>
      )}
      <section aria-labelledby="home-listen" className="home-panel home-listen">
        <h2 id="home-listen" className="home-heading">
          Listen
        </h2>
        <ul className="today-list arrive">
          <TodayRow
            book={target.book}
            label={`Listen: ${name}`}
            kind="Read aloud"
            title={name}
            note="The page follows the voice."
            icon={<Headphones size={18} strokeWidth={1.75} />}
            side={<ArrowRight className="today-arrow" size={18} strokeWidth={1.75} />}
            onPress={() => void readAloudAt(target)}
          />
        </ul>
      </section>
    </>
  );
}

/** Yours: what the reader has made of the Bible. Their favourites, their notes and their prayers. */
function Yours({
  info,
  books,
  target,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  /** Where reading goes on: what an empty list sends the reader to. */
  target: Location;
}) {
  const record = useNotes((state) => state.progress);
  const notes = useNotes((state) => state.all);
  const goTo = usePaneGoTo();
  const favourites = useMemo(() => favouritePassages(record.favourites), [record.favourites]);
  return (
    <>
      <PlaceHead title="Yours" />
      <div className="home-grid">
        <FavouriteList
          info={info}
          books={books}
          passages={favourites}
          empty={
            <Invite
              icon={Star}
              way={`Read ${chapterBook(books, target.book)} ${target.chapter}`}
              onPress={() => void goTo(target)}
            >
              A verse or a chapter you star while reading is kept here.
            </Invite>
          }
        />
        <RecentNotes
          books={books}
          notes={notes.notes}
          loaded={notes.loaded}
          empty={
            <Invite icon={NotebookPen} way="Write a note" onPress={writeNote}>
              What you write about a verse, or about anything else, is kept here.
            </Invite>
          }
        />
        <PrayerList books={books} />
      </div>
    </>
  );
}

/** Starts a study note, one bound to no verse, in the list of all notes. */
export function writeNote() {
  openNotes();
  void useNotes.getState().startNote(null);
}

export function favouriteName(books: readonly Book[], passage: FavouritePassage) {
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
  empty,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  passages: readonly FavouritePassage[];
  title?: string;
  /** What stands in place of the list while there is none; null leaves the panel out. */
  empty: ReactNode;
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
        empty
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
  empty = null,
}: {
  books: readonly Book[];
  notes: readonly Note[];
  loaded: boolean;
  title?: string;
  /** What stands in place of the list while there is none. */
  empty?: ReactNode;
}) {
  const shown = notes.slice(0, SHOWN);
  return (
    <section aria-label={title} className="home-panel">
      <h2 className="home-heading">
        {title}
        {notes.length > 0 ? <span className="home-count">{notes.length}</span> : null}
      </h2>
      {!loaded ? null : notes.length === 0 ? (
        empty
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
