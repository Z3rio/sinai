import { ArrowRight, ChevronDown, Play } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { highlighted, verseInTranslations } from "../api";
import { useCountsDays } from "../appearance";
import { dueToday, goneOverOn, minutesToGoOver } from "../byHeart";
import { chapterOf, type ExcerptOf, excerptKey, useExcerpts } from "../excerpts";
import type { Showing } from "../film";
import { reducedMotion } from "../motion";
import { bookName, chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { showPlace } from "../places";
import { dayInWords, planName } from "../plans";
import { seasonOn } from "../seasons";
import { sectionOf } from "../sections";
import { versesIn } from "../selection";
import { readAloudAt, watch } from "../speech";
import type { Streak } from "../streak";
import {
  filmFor,
  fitted,
  minutesFor,
  type NextReading,
  type Own,
  ownFor,
  readOn,
  useOpened,
  verseFor,
  wasOpened,
  wordsIn,
} from "../today";
import type { Book, Highlighted, Location, ModuleInfo } from "../types";
import { beginsAt, firstOpening, useWelcome } from "../welcome";
import { usePane, useView } from "../workspace/pane";
import { Cover, useFilms } from "./FilmShelf";
import { favouriteName, openNote, PlaceHead, sectionColour, usePaneGoTo } from "./HomePage";
import { NextMilestone } from "./Milestones";
import { passageName, when } from "./NotesPanel";
import { Print } from "./Print";
import { usePicture } from "./VersePicture";
import { Welcome } from "./Welcome";
import { WhatsNew } from "./WhatsNew";

const longDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** What keeps a day in the row: said until it is kept. */
const KEEPS =
  "A chapter read, heard or watched keeps the day, and so do verses gone over by heart.";

/** How a thing of the reader's own came to be, before the day it was. */
const MADE = { highlight: "Highlighted", favourite: "Starred", note: "Written" } as const;

/** Every highlight the reader has made; null until they are there. None where they cannot be had. */
export function useHighlights(): readonly Highlighted[] | null {
  const [found, setFound] = useState<readonly Highlighted[] | null>(null);
  useEffect(() => {
    let live = true;
    highlighted()
      .then((list) => (Array.isArray(list) ? list : []))
      .catch(() => [])
      .then((list) => live && setFound(list));
    return () => {
      live = false;
    };
  }, []);
  return found;
}

/** The minutes chapters of the translation being read take, once they are counted. */
function useMinutes(chapters: readonly Location[], translation: string): number | null {
  const [minutes, setMinutes] = useState<number | null>(null);
  const wanted = chapters.map(({ book, chapter }) => `${book} ${chapter}`).join("|");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `wanted` stands for the chapters
  useEffect(() => {
    let live = true;
    setMinutes(null);
    if (wanted === "") return;
    Promise.all(chapters.map(({ book, chapter }) => chapterOf(translation, book, chapter)))
      .then((found) => minutesFor(found.reduce((words, chapter) => words + wordsIn(chapter), 0)))
      .then(
        (found) => live && setMinutes(found),
        () => {},
      );
    return () => {
      live = false;
    };
  }, [wanted, translation]);

  return minutes;
}

/**
 * The day's verse where the translation being read has it. The list counts verses as the King
 * James Version does, and a translation may count a chapter another way, so each end is looked
 * up. Null until it is found, and where the translation leaves the verse out.
 */
function useDayVerse(date: string, translation: string): ExcerptOf | null {
  const [found, setFound] = useState<ExcerptOf | null>(null);

  useEffect(() => {
    const verse = verseFor(date);
    if (verse === null) return;
    let live = true;
    const there = async (number: number) => {
      const all = await verseInTranslations(verse.book, verse.chapter, number, "kjv").catch(
        () => null,
      );
      // Without the King James Version to count by, the numbers are taken as they stand.
      if (!Array.isArray(all)) return { chapter: verse.chapter, verse: number };
      const mine = all.find((entry) => entry.module === translation);
      return mine === undefined || mine.text === null ? null : mine;
    };
    Promise.all([there(verse.from), there(verse.to)]).then(([from, to]) => {
      if (!live) return;
      setFound(
        from === null || to === null || from.chapter !== to.chapter
          ? null
          : { book: verse.book, chapter: from.chapter, from: from.verse, to: to.verse },
      );
    });
    return () => {
      live = false;
    };
  }, [date, translation]);

  return found;
}

/** What Today's marks last showed, by name, on the day they are of. */
const late = { day: "", marks: new Map<string, unknown>() };
/** As long as a page takes to come in. */
const SETTLED = 450;

/**
 * `value`, except when the page opens and it is not what Today last showed: then what it showed
 * stands until the page has come in, so a tick made while the reader was away reading is seen
 * being made. At once under reduced motion.
 */
function useLate<T>(name: string, value: T): T {
  const [held, setHeld] = useState<{ value: T } | null>(() =>
    late.marks.has(name) && !Object.is(late.marks.get(name), value) && !reducedMotion()
      ? { value: late.marks.get(name) as T }
      : null,
  );
  useEffect(() => {
    late.marks.set(name, value);
  }, [name, value]);
  useEffect(() => {
    if (held === null) return;
    const timer = window.setTimeout(() => setHeld(null), SETTLED);
    return () => window.clearTimeout(timer);
  }, [held]);
  return held === null ? value : held.value;
}

/** One thing on the day's list: pressed to do it, ticked once it is done. */
export function TodayRow({
  id,
  book,
  label,
  kind,
  title,
  note,
  text = false,
  language,
  done = false,
  icon,
  side,
  expanded,
  onPress,
  children,
}: {
  /** Which row of the list it is, whatever it names today. */
  id?: string;
  /** The book it is of, whose part of the Bible colours it. */
  book: string;
  /** What a screen reader calls it. */
  label: string;
  /** What kind of thing it is and how long it takes, small over the title. */
  kind?: string;
  title: string;
  note?: string | undefined;
  /** The note is words of the text, in the serif. */
  text?: boolean;
  language?: string;
  done?: boolean;
  /** In place of the circle that is ticked, where there is nothing to tick. */
  icon?: ReactNode;
  side: ReactNode;
  expanded?: boolean | undefined;
  onPress: () => void;
  children?: ReactNode;
}) {
  const ticked = useLate(`row ${id ?? label}`, done);
  return (
    <li className="today-item tint" style={sectionColour(sectionOf({ code: book }))}>
      <button
        type="button"
        className="today-row"
        aria-label={`${label}${done ? ", done" : ""}`}
        aria-expanded={expanded}
        onClick={onPress}
      >
        {icon === undefined ? (
          <span className="today-check" data-done={ticked ? "" : undefined} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false">
              <path className="today-tick" d="M4 12l5 5L20 6" pathLength={1} />
            </svg>
          </span>
        ) : (
          <span className="today-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="today-words">
          {kind === undefined ? null : <span className="today-kind caps">{kind}</span>}
          <span className="today-title">{title}</span>
          {note === undefined ? null : (
            <span
              className="today-note"
              data-text={text ? "" : undefined}
              lang={text ? language : undefined}
            >
              {note}
            </span>
          )}
        </span>
        <span className="today-side" aria-hidden="true">
          {side}
        </span>
      </button>
      {children}
    </li>
  );
}

/** The flame beside the days in a row, cut in two faces as the mark is: one lit, one in shade. */
export function Flame({ lit, size = 18 }: { lit: boolean; size?: number }) {
  return (
    <svg
      className="today-flame"
      data-lit={lit ? "" : undefined}
      viewBox="0 0 16 20"
      width={size * 0.8}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10 0 7.2 4.5 6.2 11 3.2 4.5 1.5 11 2 15 4.5 18.5 8 20 10 14 9.2 8Z" />
      <path d="M10 0 12.3 5 14.5 10.5 14 15 11.5 18.5 8 20 10 14 9.2 8Z" />
    </svg>
  );
}

/**
 * The days in a row beside the last seven days: a square each, filled where a chapter was read,
 * outlined in the accent on a day of rest, outlined plainly while today is still open. Under
 * them the longest row, when it is longer than this one. A row that has ended is not spoken of.
 * Where the reader has the days in a row left out, only the squares stand, and a day of rest is
 * a day like any other not read.
 */
function Rhythm({ streak, counted }: { streak: Streak; counted: boolean }) {
  const days = useLate("days", streak.days);
  const kept = useLate("kept", streak.today);
  const first = useRef(days);
  const read = streak.week.filter((day) => day.state === "read").length;
  const rest = counted ? streak.week.filter((day) => day.state === "rest").length : 0;
  return (
    <div className="today-rhythm">
      <div className="today-rhythm-row">
        {days === 0 || !counted ? null : (
          <p className="today-streak">
            <Flame lit={kept} />
            <span
              key={days}
              className="today-streak-days"
              data-up={days > first.current ? "" : undefined}
            >
              {days}
            </span>
            <span className="today-streak-words">{days === 1 ? "day" : "days in a row"}</span>
          </p>
        )}
        <p
          className="today-week"
          role="img"
          aria-label={`${read} of the last 7 days read${rest === 0 ? "" : `, ${rest} of rest`}`}
        >
          {streak.week.map((day, at) => (
            <span
              key={day.date}
              data-state={
                at === 6 && day.state === "read" && !kept
                  ? "open"
                  : day.state === "rest" && !counted
                    ? "missed"
                    : day.state
              }
            />
          ))}
        </p>
      </div>
      {counted && streak.longest > streak.days ? (
        <p className="today-longest">
          Longest: {streak.longest} {streak.longest === 1 ? "day" : "days"}
        </p>
      ) : null}
    </div>
  );
}

const same = (a: Location, b: Location) => a.book === b.book && a.chapter === b.chapter;

const verseName = (books: readonly Book[], verse: ExcerptOf) =>
  `${chapterBook(books, verse.book)} ${verse.chapter}:${verse.from}${
    verse.to === verse.from || verse.to === null ? "" : `\u2013${verse.to}`
  }`;

/**
 * Today: a short list for the day, each thing with its kind and its minutes, ticked once it is
 * done, and the days in a row beside the title. In a season of the church's year one row names
 * it, with the chapter for that day (`seasons.ts`). A chapter read, heard or watched keeps the day,
 * and so do verses gone over by heart; nothing here says what was missed.
 */
export function Today({
  info,
  books,
  now,
  today,
  streak,
  next,
  ready,
  children,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  now: number;
  /** The date, as `2026-12-24`. */
  today: string;
  streak: Streak;
  next: NextReading | null;
  /** The reader's marks and plan are there, so the list will not change under them. */
  ready: boolean;
  /** What stands beside the list. */
  children?: ReactNode;
}) {
  const record = useNotes((state) => state.progress);
  const notes = useNotes((state) => state.all);
  const stopped = useView("reading").location;
  const goTo = usePaneGoTo();
  const pane = usePane();
  const opened = useOpened((state) => state.opened);
  const open = useOpened((state) => state.open);
  const films = useFilms();
  const highlights = useHighlights();
  const [verseOpen, setVerseOpen] = useState(false);
  const counted = useCountsDays();
  const welcome = useWelcome();
  // Nothing is said of keeping a day where the days in a row are left out.
  const keeps = counted && !streak.today ? KEEPS : "";
  // Yesterday's ticks are not today's.
  if (late.day !== today) {
    late.day = today;
    late.marks.clear();
  }

  const readToday = readOn(record.read, today);
  const latest = readToday[0];
  // How long the reader has said a day may take, if they have: the list then keeps to it.
  const time = record.minutes;
  // What the reading takes, or once some is read took: only a day of so many minutes asks that.
  const minutes = useMinutes(
    latest === undefined ? (next?.chapters ?? []) : time === null ? [] : readToday,
    info.id,
  );
  const verse = useDayVerse(today, info.id);
  const own = useMemo<Own | null>(
    () =>
      !ready || !notes.loaded || highlights === null
        ? null
        : ownFor(today, { highlights, favourites: record.favourites, notes: notes.notes }),
    [ready, notes, highlights, record.favourites, today],
  );
  const film = ready ? filmFor(films, record.watched, today) : null;

  // What the reader has made is all here: whether there is any of it decides the welcome.
  const known = record.loaded && notes.loaded && highlights !== null;
  const untouched =
    known &&
    record.read.length === 0 &&
    record.favourites.length === 0 &&
    record.plan === null &&
    notes.notes.length === 0 &&
    highlights.length === 0;
  const setWelcome = welcome.set;
  useEffect(() => {
    // A reader who has read or written anything is never welcomed.
    if (known && !untouched && !welcome.seen) setWelcome({ seen: true });
  }, [known, untouched, welcome.seen, setWelcome]);
  // The season of the church's year, where the translation being read has the day's chapter.
  const season = useMemo(() => {
    const found = seasonOn(today);
    const book = books.find(({ code }) => code === found?.reading.book);
    return found !== null && book?.chapters.includes(found.reading.chapter) === true ? found : null;
  }, [today, books]);
  const seasonMinutes = useMinutes(season === null ? [] : [season.reading], info.id);
  // The next reading is the season's own chapter: one row says both.
  const seasonal =
    season !== null &&
    latest === undefined &&
    next !== null &&
    next.plan === null &&
    same(next.target, season.reading);
  // The film of the season's chapter, which its row offers.
  const seasonFilm =
    season === null ? undefined : films.find((candidate) => same(candidate, season.reading));

  const opening: ExcerptOf | null =
    next === null || next.plan !== null ? null : { ...next.target, from: 1, to: 1 };
  const ownPassage = own === null || own.kind === "note" ? null : own.passage;
  const texts = useExcerpts(
    [opening, verse, ownPassage].filter((passage) => passage !== null),
    info.id,
  );
  const words = (passage: ExcerptOf | null) =>
    passage === null ? undefined : (texts.get(excerptKey(passage)) ?? "\u00a0");

  // On a first opening the welcome is there at once, before the notes have answered: on the web
  // they wait for the engine, and the page must not.
  if (!welcome.seen && (known ? untouched : firstOpening)) {
    return <Welcome book={(next?.target ?? stopped).book} begins={beginsAt(books)} />;
  }

  const rows: { id: string; done: boolean; minutes: number | null; row: ReactNode }[] = [];
  const listens = welcome.first === "listen";

  if (ready && latest !== undefined) {
    const on = next?.target ?? latest;
    const name = `${chapterBook(books, latest.book)} ${latest.chapter}`;
    const said =
      readToday.length === 1 ? "Read today." : `${readToday.length} chapters read today.`;
    rows.push({
      id: "read",
      done: true,
      minutes,
      row: (
        <TodayRow
          id="read"
          book={latest.book}
          label={`Read: ${name}`}
          kind="Read"
          title={name}
          note={next === null ? said : `${said} ${dayInWords(books, [next.target])} is next.`}
          done
          side={<span className="today-numeral">{latest.chapter}</span>}
          onPress={() => void goTo(on)}
        />
      ),
    });
  } else if (ready && next !== null && !seasonal) {
    const name = dayInWords(books, next.chapters);
    rows.push({
      id: "read",
      done: false,
      minutes,
      row: (
        <TodayRow
          id="read"
          book={next.target.book}
          label={`${listens ? "Listen" : "Read"}: ${name}`}
          kind={listens ? "Listen" : minutes === null ? "Read" : `Read · ${minutes} min`}
          title={name}
          note={
            next.plan === null
              ? words(opening)
              : `${planName(next.plan.id, time)}, day ${next.plan.day} of ${next.plan.days}`
          }
          text={next.plan === null}
          language={info.language}
          side={<span className="today-numeral">{next.target.chapter}</span>}
          onPress={() => void (listens ? readAloudAt(next.target) : goTo(next.target))}
        />
      ),
    });
  }

  if (ready && season !== null) {
    const { reading } = season;
    const name = `${chapterBook(books, reading.book)} ${reading.chapter}`;
    const done = readToday.some((entry) => same(entry, reading));
    const showing = seasonFilm;
    rows.push({
      id: "season",
      done,
      minutes: seasonMinutes,
      row: (
        <TodayRow
          id="season"
          book={reading.book}
          label={`${season.name}: ${name}`}
          kind={seasonMinutes === null ? season.name : `${season.name} · ${seasonMinutes} min`}
          title={name}
          note={season.said}
          done={done}
          side={
            showing === undefined ? (
              <span className="today-numeral">{reading.chapter}</span>
            ) : (
              <Cover film={showing} />
            )
          }
          onPress={() => void goTo(reading)}
        >
          {showing === undefined ? null : (
            <div className="today-season">
              <button type="button" className="today-way" onClick={() => void watch(showing)}>
                <Play className="today-way-arrow" size={13} strokeWidth={2} aria-hidden="true" />
                Watch the film · {showing.minutes} min
              </button>
            </div>
          )}
        </TodayRow>
      ),
    });
  }

  if (verse !== null) {
    const name = verseName(books, verse);
    const from = verse.from ?? 1;
    const to = verse.to ?? from;
    const picture = () =>
      void chapterOf(info.id, verse.book, verse.chapter).then((chapter) =>
        usePicture.getState().show({
          book: verse.book,
          chapter: verse.chapter,
          reference: name,
          translation: info.name,
          verses: versesIn(chapter.verses, from, to),
        }),
      );
    rows.push({
      id: "verse",
      done: wasOpened(opened, today, "verse"),
      minutes: 1,
      row: (
        <TodayRow
          id="verse"
          book={verse.book}
          label={`Verse for today: ${name}`}
          kind="Verse · 1 min"
          title={name}
          note={verseOpen ? undefined : words(verse)}
          text
          language={info.language}
          done={wasOpened(opened, today, "verse")}
          side={<ChevronDown className="today-arrow" size={18} strokeWidth={1.75} />}
          expanded={verseOpen}
          onPress={() => {
            setVerseOpen(!verseOpen);
            open(today, "verse");
          }}
        >
          {verseOpen ? (
            <div className="today-verse">
              <blockquote className="today-verse-words" lang={info.language}>
                {words(verse)}
              </blockquote>
              <div className="today-ways">
                <button
                  type="button"
                  className="today-way"
                  onClick={() =>
                    void goTo({ book: verse.book, chapter: verse.chapter, verse: from, to })
                  }
                >
                  Read {chapterBook(books, verse.book)} {verse.chapter}
                  <ArrowRight
                    className="today-way-arrow"
                    size={15}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
                <button type="button" className="today-way" onClick={picture}>
                  Picture
                </button>
              </div>
            </div>
          ) : null}
        </TodayRow>
      ),
    });
  }

  if (own !== null) {
    const kind = `${MADE[own.kind]} ${when(own.at, now)} · 1 min`;
    const done = wasOpened(opened, today, "own");
    const side = <ArrowRight className="today-arrow" size={18} strokeWidth={1.75} />;
    if (own.kind === "note") {
      const { note } = own;
      const heading = note.title?.trim() || note.body.trim().split("\n")[0] || "Note";
      rows.push({
        id: "own",
        done,
        minutes: 1,
        row: (
          <TodayRow
            id="own"
            book={note.passage?.book ?? stopped.book}
            label={`Your note: ${heading}`}
            kind={kind}
            title={heading}
            note={note.passage === null ? "Study note" : passageName(books, note.passage)}
            done={done}
            side={side}
            onPress={() => {
              open(today, "own");
              openNote(note);
            }}
          />
        ),
      });
    } else {
      const { passage } = own;
      const name = favouriteName(books, passage);
      rows.push({
        id: "own",
        done,
        minutes: 1,
        row: (
          <TodayRow
            id="own"
            book={passage.book}
            label={`Your ${own.kind}: ${name}`}
            kind={kind}
            title={name}
            note={words(passage)}
            text
            language={info.language}
            done={done}
            side={side}
            onPress={() => {
              open(today, "own");
              void goTo(
                passage.from === null
                  ? { book: passage.book, chapter: passage.chapter }
                  : {
                      book: passage.book,
                      chapter: passage.chapter,
                      verse: passage.from,
                      to: passage.to ?? passage.from,
                    },
              );
            }}
          />
        ),
      });
    }
  }

  // One film at a time: where the season's row offers its chapter's, no other is put forward.
  if (film !== null && seasonFilm === undefined)
    rows.push({
      id: "film",
      done: film.done,
      minutes: film.film.minutes,
      row: <FilmRow books={books} {...film} />,
    });

  // Verses by heart: a row on a day some are due, ticked once they are gone over.
  const due = ready ? dueToday(record.byHeart, today) : [];
  const goneOver = ready ? goneOverOn(record.byHeart, today) : [];
  const first = due[0] ?? goneOver[0];
  if (first !== undefined) {
    const finished = due.length === 0;
    const count = finished ? goneOver.length : due.length;
    const title = `${count} ${count === 1 ? "verse" : "verses"} ${finished ? "gone over" : "to go over"}`;
    rows.push({
      id: "by-heart",
      done: finished,
      minutes: minutesToGoOver(count),
      row: (
        <TodayRow
          id="by-heart"
          book={first.passage.book}
          label={`By heart: ${title}`}
          kind={finished ? "By heart" : `By heart · ${minutesToGoOver(due.length)} min`}
          title={title}
          note={(finished ? goneOver : due)
            .map((verse) => passageName(books, verse.passage))
            .join(", ")}
          done={finished}
          side={<ArrowRight className="today-arrow" size={18} strokeWidth={1.75} />}
          onPress={() => showPlace("explore", pane.id)}
        />
      ),
    });
  }

  // A reader who likes to watch has the day's film first, where there is one.
  if (welcome.first === "watch") {
    const lead = seasonFilm === undefined ? "film" : "season";
    rows.sort((a, b) => Number(b.id === lead) - Number(a.id === lead));
  }

  // With a time for a day, only what fits in it counts for the day: the rest waits below.
  const [forToday, more] = time === null ? [rows, []] : fitted(rows, time);
  const done = forToday.filter((row) => row.done).length;
  const book = books.find((candidate) => candidate.code === (next?.target ?? stopped).book);

  return (
    <>
      <PlaceHead title="Today" date={longDate.format(now)}>
        <Rhythm streak={streak} counted={counted} />
      </PlaceHead>
      <div className="today">
        <div>
          <ul className="today-list arrive" aria-label="For today">
            {forToday.map(({ id, row }) => (
              <Fragment key={id}>{row}</Fragment>
            ))}
          </ul>
          {forToday.length === 0 || (done === 0 && keeps === "") ? null : (
            <p className="today-count">
              {done === 0
                ? keeps
                : done === forToday.length
                  ? done === 1
                    ? "Done."
                    : `All ${done} done.`
                  : `${done} of ${forToday.length} done. ${keeps}`.trim()}
            </p>
          )}
          {more.length === 0 ? null : (
            <>
              <h2 id="today-more" className="today-more">
                If you have more time
              </h2>
              <ul className="today-list" aria-labelledby="today-more">
                {more.map(({ id, row }) => (
                  <Fragment key={id}>{row}</Fragment>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="today-aside">
          <WhatsNew />
          {book === undefined ? null : <BookStanding book={book} books={books} />}
          {ready ? <NextMilestone books={books} now={now} /> : null}
          {children}
        </div>
      </div>
    </>
  );
}

function FilmRow({ books, film, done }: { books: readonly Book[]; film: Showing; done: boolean }) {
  const name = `${chapterBook(books, film.book)} ${film.chapter}`;
  return (
    <TodayRow
      id="film"
      book={film.book}
      label={`Watch: ${name}`}
      kind={`Watch · ${film.minutes} min`}
      title={name}
      note="The chapter as a film"
      done={done}
      side={<Cover film={film} />}
      onPress={() => void watch(film)}
    />
  );
}

/** The print of the book being read, and how much of it is read. */
function BookStanding({ book, books }: { book: Book; books: readonly Book[] }) {
  const read = useNotes((state) => state.progress.read);
  const inBook = new Set(read.filter((entry) => entry.book === book.code).map((e) => e.chapter));
  const readHere = book.chapters.filter((chapter) => inBook.has(chapter)).length;
  return (
    <div className="today-book tint" style={sectionColour(sectionOf(book))}>
      <Print book={book.code} />
      <p className="today-book-foot">
        <span>{bookName(books, book.code)}</span>
        <span className="meter" aria-hidden="true">
          <span style={{ width: `${(readHere / book.chapters.length) * 100}%` }} />
        </span>
        <span>
          {readHere} of {book.chapters.length} {book.chapters.length === 1 ? "chapter" : "chapters"}{" "}
          read
        </span>
      </p>
    </div>
  );
}
