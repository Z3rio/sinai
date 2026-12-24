import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useMemo, useState } from "react";
import { highlighted, verseInTranslations } from "../api";
import { chapterOf, type ExcerptOf, excerptKey, useExcerpts } from "../excerpts";
import type { Showing } from "../film";
import { bookName, chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { dayInWords, planInfo } from "../plans";
import type { Day } from "../progress";
import { sectionOf } from "../sections";
import { versesIn } from "../selection";
import { watch } from "../speech";
import {
  filmFor,
  minutesFor,
  type NextReading,
  type Own,
  ownFor,
  readOn,
  rhythm,
  useOpened,
  verseFor,
  wasOpened,
  wordsIn,
} from "../today";
import type { Book, Highlighted, Location, ModuleInfo } from "../types";
import { useView } from "../workspace/pane";
import { Cover, useFilms } from "./FilmShelf";
import { favouriteName, openNote, PlaceHead, sectionColour, usePaneGoTo } from "./HomePage";
import { passageName, when } from "./NotesPanel";
import { Print } from "./Print";
import { usePicture } from "./VersePicture";

const longDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** How a thing of the reader's own came to be, before the day it was. */
const MADE = { highlight: "Highlighted", favourite: "Starred", note: "Written" } as const;

/** Every highlight the reader has made; null until they are there. None where they cannot be had. */
function useHighlights(): readonly Highlighted[] | null {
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

/** One thing on the day's list: pressed to do it, ticked once it is done. */
export function TodayRow({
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
  /** The book it is of, whose part of the Bible colours it. */
  book: string;
  /** What a screen reader calls it. */
  label: string;
  kind: string;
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
          <span className="today-check" data-done={done ? "" : undefined} aria-hidden="true">
            {done ? <Check size={12} strokeWidth={2.75} /> : null}
          </span>
        ) : (
          <span className="today-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="today-words">
          <span className="today-kind caps">{kind}</span>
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

/** The last seven days as squares, the ones kept filled, and how many that is. */
function Week({ week, kept }: { week: readonly Day[]; kept: readonly boolean[] }) {
  const days = kept.filter(Boolean).length;
  return (
    <p className="today-week">
      <span className="today-week-days" aria-hidden="true">
        {week.map((day, at) => (
          <span key={day.date} data-kept={kept[at] === true ? "" : undefined} />
        ))}
      </span>
      {days === 0 ? null : <span>{days} of the last 7 days</span>}
    </p>
  );
}

const verseName = (books: readonly Book[], verse: ExcerptOf) =>
  `${chapterBook(books, verse.book)} ${verse.chapter}:${verse.from}${
    verse.to === verse.from || verse.to === null ? "" : `\u2013${verse.to}`
  }`;

/**
 * Today: a short list for the day, each thing with its kind and its minutes, ticked once it is
 * done, and the week beside the title. Reading, hearing and watching a chapter all count, and
 * any one thing keeps the day; nothing here says what was missed.
 */
export function Today({
  info,
  books,
  now,
  today,
  week,
  next,
  ready,
  children,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  now: number;
  /** The date, as `2026-12-24`. */
  today: string;
  week: readonly Day[];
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
  const opened = useOpened((state) => state.opened);
  const open = useOpened((state) => state.open);
  const films = useFilms();
  const highlights = useHighlights();
  const [verseOpen, setVerseOpen] = useState(false);

  const readToday = readOn(record.read, today);
  const latest = readToday[0];
  const minutes = useMinutes(latest === undefined ? (next?.chapters ?? []) : [], info.id);
  const verse = useDayVerse(today, info.id);
  const own = useMemo<Own | null>(
    () =>
      !ready || !notes.loaded || highlights === null
        ? null
        : ownFor(today, { highlights, favourites: record.favourites, notes: notes.notes }),
    [ready, notes, highlights, record.favourites, today],
  );
  const film = ready ? filmFor(films, record.read, today) : null;

  const opening: ExcerptOf | null =
    next === null || next.plan !== null ? null : { ...next.target, from: 1, to: 1 };
  const ownPassage = own === null || own.kind === "note" ? null : own.passage;
  const texts = useExcerpts(
    [opening, verse, ownPassage].filter((passage) => passage !== null),
    info.id,
  );
  const words = (passage: ExcerptOf | null) =>
    passage === null ? undefined : (texts.get(excerptKey(passage)) ?? "\u00a0");

  const rows: { id: string; done: boolean; row: ReactNode }[] = [];

  if (ready && latest !== undefined) {
    const on = next?.target ?? latest;
    const name = `${chapterBook(books, latest.book)} ${latest.chapter}`;
    const said =
      readToday.length === 1 ? "Read today." : `${readToday.length} chapters read today.`;
    rows.push({
      id: "read",
      done: true,
      row: (
        <TodayRow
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
  } else if (ready && next !== null) {
    const name = dayInWords(books, next.chapters);
    rows.push({
      id: "read",
      done: false,
      row: (
        <TodayRow
          book={next.target.book}
          label={`Read: ${name}`}
          kind={minutes === null ? "Read" : `Read · ${minutes} min`}
          title={name}
          note={
            next.plan === null
              ? words(opening)
              : `${planInfo(next.plan.id)?.name ?? "Reading plan"}, day ${next.plan.day} of ${next.plan.days}`
          }
          text={next.plan === null}
          language={info.language}
          side={<span className="today-numeral">{next.target.chapter}</span>}
          onPress={() => void goTo(next.target)}
        />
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
      row: (
        <TodayRow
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
        row: (
          <TodayRow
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
        row: (
          <TodayRow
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

  if (film !== null)
    rows.push({ id: "film", done: film.done, row: <FilmRow books={books} {...film} /> });

  const done = rows.filter((row) => row.done).length;
  const book = books.find((candidate) => candidate.code === (next?.target ?? stopped).book);

  return (
    <>
      <PlaceHead title="Today" date={longDate.format(now)}>
        <Week week={week} kept={rhythm(week, opened)} />
      </PlaceHead>
      <div className="today">
        <div>
          <ul className="today-list" aria-label="For today">
            {rows.map(({ id, row }) => (
              <Fragment key={id}>{row}</Fragment>
            ))}
          </ul>
          {rows.length === 0 ? null : (
            <p className="today-count">
              {done === 0
                ? "Any one of them keeps the day."
                : done === rows.length
                  ? done === 1
                    ? "Done."
                    : `All ${done} done.`
                  : `${done} of ${rows.length} done. Any one of them keeps the day.`}
            </p>
          )}
        </div>
        <div className="today-aside">
          {book === undefined ? null : <BookStanding book={book} books={books} />}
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
