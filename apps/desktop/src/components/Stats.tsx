import { ArrowRight } from "lucide-react";
import {
  type HTMLAttributes,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getChapter } from "../api";
import { useCountsDays } from "../appearance";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { showPlace } from "../places";
import type { Progress } from "../progress";
import { type Section, sectionOf } from "../sections";
import {
  aboutTime,
  booksFinished,
  type DayCount,
  everyDays,
  type Findings,
  findingsOf,
  LEVELS,
  lastDays,
  levelOf,
  type Span,
  WEEKS,
  weekdayOf,
  type Year,
  yearOf,
} from "../stats";
import { useReader } from "../store";
import { restOf, type Streak } from "../streak";
import { type NextReading, WORDS_A_MINUTE, wordsIn } from "../today";
import type { Book, Colour, Location, ModuleInfo, ReadChapter } from "../types";
import { usePane } from "../workspace/pane";
import { sectionColour, usePaneGoTo } from "./HomePage";
import { Invite } from "./Invite";
import { LookBackOffer, LookBackWays } from "./LookBack";
import { Milestones } from "./Milestones";
import { Flame, useHighlights } from "./Today";

const count = new Intl.NumberFormat("en-GB");
const oneDecimal = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const monthName = new Intl.DateTimeFormat("en-GB", { month: "short" });
const weekdayName = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const fullDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
const dayMonthYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Noon of a local date, so that no time zone can turn it into the day before. */
const noon = (date: string) => new Date(`${date}T12:00`);

/** A day as "24 December", with its year when that is not this one. */
const dayOf = (date: string, today: string) =>
  (date.slice(0, 4) === today.slice(0, 4) ? dayMonth : dayMonthYear).format(noon(date));

const chapters = (number: number) =>
  `${count.format(number)} ${number === 1 ? "chapter" : "chapters"}`;
const days = (number: number) => `${count.format(number)} ${number === 1 ? "day" : "days"}`;

const bookName = (books: readonly Book[], code: string) =>
  books.find((book) => book.code === code)?.name ?? code;

/** A day and what was read on it, as the line under a chart says it. */
const said = (day: DayCount) =>
  `${fullDate.format(noon(day.date))}: ${day.count === 0 ? "none" : chapters(day.count)}`;

/** The strip of the whole Bible: a mark for every chapter, so many to a row. */
const PER_ROW = 120;
const MARK = 2;
const STEP = 3;
const MARK_HEIGHT = 11;
const ROW = 15;

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const COLOURS: readonly Colour[] = ["yellow", "green", "blue", "pink", "purple"];

/**
 * Which mark of a chart is picked out: the one under the pointer, the one tapped, or the one
 * the arrow keys have come to. What it stands for is said in the line under the chart, so a
 * finger does not cover it and a screen reader hears it.
 */
function useMark(
  marks: number,
  step: { across: number; down: number },
): [number | null, HTMLAttributes<HTMLElement>] {
  const [at, setAt] = useState<number | null>(null);
  const pick = (target: EventTarget) => {
    const found = (target as HTMLElement).closest<HTMLElement>("[data-at]")?.dataset.at;
    if (found !== undefined) setAt(Number(found));
  };
  return [
    at,
    {
      tabIndex: 0,
      onPointerMove: (event) => pick(event.target),
      onPointerDown: (event) => pick(event.target),
      // A tap stays until the next one: only a mouse leaves.
      onPointerLeave: (event) => event.pointerType === "mouse" && setAt(null),
      onBlur: () => setAt(null),
      onKeyDown: (event) => {
        const by = {
          ArrowLeft: -step.across,
          ArrowRight: step.across,
          ArrowUp: -step.down,
          ArrowDown: step.down,
        }[event.key];
        if (event.key === "Escape") setAt(null);
        else if (event.key === "Home") setAt(0);
        else if (event.key === "End") setAt(marks - 1);
        else if (by !== undefined && by !== 0)
          setAt(at === null ? marks - 1 : Math.max(0, Math.min(marks - 1, at + by)));
        else return;
        event.preventDefault();
      },
    },
  ];
}

// shortcut: the words are counted by fetching every chapter read, a few at a time; if that is
// ever slow for a reader of the whole Bible, the service should count them in one command.
/** Words of the chapters counted so far, by translation. */
const counted = new Map<string, number>();
const AT_A_TIME = 10;

/** The words in the chapters read, counted a few chapters at a time; null until all are. */
function useWordsRead(
  translation: string,
  books: readonly Book[],
  read: readonly ReadChapter[],
): number | null {
  const [words, setWords] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    const has = new Set(
      books.flatMap((book) => book.chapters.map((chapter) => `${book.code} ${chapter}`)),
    );
    const wanted = read.filter((entry) => has.has(`${entry.book} ${entry.chapter}`));
    void (async () => {
      let total = 0;
      for (let from = 0; from < wanted.length; from += AT_A_TIME) {
        const found = await Promise.all(
          wanted.slice(from, from + AT_A_TIME).map(async ({ book, chapter }) => {
            const key = `${translation} ${book} ${chapter}`;
            const known = counted.get(key) ?? wordsIn(await getChapter(book, chapter, translation));
            counted.set(key, known);
            return known;
          }),
        );
        if (!live) return;
        total += found.reduce((sum, each) => sum + each, 0);
      }
      setWords(total);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [translation, books, read]);
  return words;
}

/**
 * Stats: what the reading comes to, the most telling first. All of it is worked out from what
 * the notebook holds (`src/stats.ts`, `src/streak.ts`); a reader who has read nothing is asked
 * in, not shown a page of noughts.
 */
export function Stats({
  info,
  books,
  progress,
  streak,
  now,
  today,
  next,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  progress: Progress;
  streak: Streak;
  now: number;
  today: string;
  next: NextReading | null;
}) {
  const pane = usePane();
  const record = useNotes((state) => state.progress);
  const notes = useNotes((state) => state.all);
  const highlights = useHighlights();
  const read = record.read;
  const year = useMemo(() => yearOf(read, now), [read, now]);
  const recent = useMemo(() => lastDays(read, now), [read, now]);
  const findings = useMemo(() => findingsOf(books, read, now), [books, read, now]);
  const finished = useMemo(() => booksFinished(books, read), [books, read]);
  const words = useWordsRead(info.id, books, read);
  const counted = useCountsDays();

  if (!record.loaded) return null;

  const made = (
    <Made
      notes={notes.notes.length}
      highlights={highlights ?? []}
      verses={record.favourites.filter((favourite) => favourite.verse !== null).length}
      whole={record.favourites.filter((favourite) => favourite.verse === null).length}
    />
  );

  if (read.length === 0) {
    return (
      <div className="stats">
        <section className="home-panel stats-invite" aria-label="Nothing to count yet">
          <p className="stats-invite-title">Nothing to count yet.</p>
          <p className="stats-invite-text">
            At the end of a chapter, Mark as read counts it. From the first one this page fills:
            {counted ? " your days in a row," : ""} the year with a square for each day, and how far
            through the Bible you have come.
          </p>
          {next === null ? null : (
            <button
              type="button"
              className="today-way"
              onClick={() => void useReader.getState().goTo(next.target, true, pane.id)}
            >
              Read {chapterBook(books, next.target.book)} {next.target.chapter}
              <ArrowRight
                className="today-way-arrow"
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          )}
        </section>
        {made}
      </div>
    );
  }

  return (
    <div className="stats">
      <LookBackOffer books={books} read={read} now={now} />
      {counted ? <Row streak={streak} /> : null}

      <section className="home-panel" aria-labelledby="stats-year">
        <h2 id="stats-year" className="home-heading">
          The last year
        </h2>
        <YearCalendar year={year} today={today} />
      </section>

      <div className="home-grid">
        <section className="home-panel" aria-labelledby="stats-days">
          <h2 id="stats-days" className="home-heading">
            The last 30 days
          </h2>
          <DayBars span={recent} today={today} books={books} next={next?.target ?? null} />
        </section>
        <section className="home-panel" aria-labelledby="stats-findings">
          <h2 id="stats-findings" className="home-heading">
            What stands out
          </h2>
          <FindingList books={books} findings={findings} today={today} />
        </section>
      </div>

      <section className="home-panel" aria-labelledby="stats-whole">
        <h2 id="stats-whole" className="home-heading">
          The whole Bible
        </h2>
        <div className="home-grid stats-whole">
          <div>
            <div className="home-figures">
              <Figure
                value={count.format(progress.all.read)}
                label={`of ${count.format(progress.all.total)} chapters read`}
              />
              <Figure value={String(finished)} label={`of ${books.length} books finished`} />
              <Figure
                value={count.format(progress.days)}
                label={progress.days === 1 ? "day of reading" : "days of reading"}
              />
            </div>
            <BibleStrip books={books} read={read} done={progress.all.read} />
            {words === null || words === 0 ? null : (
              <p className="home-week-line">
                About {aboutTime(words / WORDS_A_MINUTE)} of reading in all.
              </p>
            )}
          </div>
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
        </div>
      </section>

      {made}

      <Milestones books={books} read={read} />
      <LookBackWays books={books} read={read} now={now} />
    </div>
  );
}

/** The days in a row, large, beside the week they end in. A row that has ended is not mourned. */
function Row({ streak }: { streak: Streak }) {
  const standing = streak.days > 0;
  const shown = standing ? streak.days : streak.longest;
  const read = streak.week.filter((day) => day.state === "read").length;
  const rest = streak.week.filter((day) => day.state === "rest").length;
  return (
    <section className="home-panel stats-row" aria-labelledby="stats-row">
      <h2 id="stats-row" className="home-heading">
        Days in a row
      </h2>
      <div className="stats-row-body">
        <p className="stats-row-figure">
          {standing ? <Flame lit={streak.today} size={36} /> : null}
          <span className="stats-row-days">{shown}</span>
          <span className="stats-row-words">
            {standing
              ? shown === 1
                ? "day in a row"
                : "days in a row"
              : shown === 1
                ? "day, your longest row"
                : "days, your longest row"}
            {restOf(standing ? streak.rest : streak.longestRest)}
          </span>
        </p>
        <div className="stats-row-side">
          <ol
            className="stats-week"
            role="img"
            aria-label={`${read} of the last 7 days read${rest === 0 ? "" : `, ${rest} of rest`}`}
          >
            {streak.week.map((day) => (
              <li key={day.date}>
                <span className="stats-week-mark" data-state={day.state} />
                {WEEKDAYS[weekdayOf(day.date)]}
              </li>
            ))}
          </ol>
          <p className="stats-row-note">
            {[
              !standing
                ? null
                : streak.longest > streak.days
                  ? `Longest: ${days(streak.longest)}${restOf(streak.longestRest)}.`
                  : streak.days > 1
                    ? "This is your longest row."
                    : null,
              streak.today
                ? "Today is kept."
                : standing
                  ? "A chapter today keeps it going."
                  : "A chapter today starts a new row.",
            ]
              .filter((line) => line !== null)
              .join(" ")}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * The last year, a square a day in weeks from Monday, the darker the more chapters were read:
 * one hue, light to dark. The day under the pointer, a tap or the arrow keys is said below.
 */
function YearCalendar({ year, today }: { year: Year; today: string }) {
  const [at, marks] = useMark(year.days.length, { across: 7, down: 1 });
  const readout = useId();
  const scroller = useRef<HTMLDivElement>(null);
  // Where the year is wider than the page it scrolls, and opens at today.
  useLayoutEffect(() => {
    if (scroller.current !== null) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);
  const picked = at === null ? undefined : year.days[at];
  return (
    <figure className="stats-chart">
      <div className="stats-year">
        <div className="stats-year-days" aria-hidden="true">
          <span style={{ gridRow: 1 }}>Mon</span>
          <span style={{ gridRow: 3 }}>Wed</span>
          <span style={{ gridRow: 5 }}>Fri</span>
        </div>
        <div ref={scroller} className="stats-year-scroll">
          <div className="stats-year-inner">
            <div className="stats-year-months" aria-hidden="true">
              {year.months
                .filter((month) => month.week < WEEKS - 1)
                .map((month) => (
                  <span key={month.date} style={{ gridColumn: month.week + 1 }}>
                    {monthName.format(noon(month.date))}
                  </span>
                ))}
            </div>
            {/* biome-ignore lint/a11y/useSemanticElements: a chart, not a set of form fields */}
            <div
              className="stats-year-grid"
              role="group"
              aria-label="The last year, a square for each day. The arrow keys go from day to day."
              aria-describedby={readout}
              {...marks}
            >
              {year.days.map((day, index) => (
                <span
                  key={day.date}
                  data-at={index}
                  data-level={levelOf(day.count)}
                  data-today={day.date === today ? "" : undefined}
                  data-picked={index === at ? "" : undefined}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption id={readout} className="stats-readout" aria-live="polite">
        {picked !== undefined
          ? said(picked)
          : year.best === null
            ? "The squares fill again from the next chapter you read."
            : `${chapters(year.chapters)} on ${days(year.read)}. The most in a day: ${
                year.best.count
              }, on ${dayOf(year.best.date, today)}.`}
      </figcaption>
      <p className="stats-legend">
        A day’s chapters
        {LEVELS.map((label, index) => (
          <span key={label}>
            <i data-level={index + 1} aria-hidden="true" />
            {label}
          </span>
        ))}
      </p>
    </figure>
  );
}

/** How the last thirty days' chapters come to a day, said without a number too small to mean. */
const usual = (span: Span) => {
  const average = span.chapters / span.days.length;
  return average >= 1
    ? `${oneDecimal.format(average)} a day on average`
    : `about ${everyDays(average)}`;
};

/** The chapters of each of the last thirty days as thin bars, with their average drawn across. */
function DayBars({
  span,
  today,
  books,
  next,
}: {
  span: Span;
  today: string;
  books: readonly Book[];
  /** Where reading goes on, for when the days are bare. */
  next: Location | null;
}) {
  const goTo = usePaneGoTo();
  const [at, marks] = useMark(span.days.length, { across: 1, down: 0 });
  const readout = useId();
  const top = span.best?.count ?? 0;
  const average = span.chapters / span.days.length;
  const picked = at === null ? undefined : span.days[at];
  const first = span.days[0];
  if (span.best === null || first === undefined) {
    return (
      <Invite
        way={next === null ? undefined : `Read ${chapterBook(books, next.book)} ${next.chapter}`}
        onPress={next === null ? undefined : () => void goTo(next)}
      >
        The bars begin again with the next chapter you read.
      </Invite>
    );
  }
  return (
    <figure className="stats-chart">
      <div className="stats-bars-plot">
        <span className="stats-bars-top" aria-hidden="true">
          {top}
        </span>
        {/* biome-ignore lint/a11y/useSemanticElements: a chart, not a set of form fields */}
        <div
          className="stats-bars"
          role="group"
          aria-label="Chapters read on each of the last 30 days. The arrow keys go from day to day."
          aria-describedby={readout}
          {...marks}
        >
          {span.days.map((day, index) => (
            <span key={day.date} data-at={index} data-picked={index === at ? "" : undefined}>
              {day.count === 0 ? null : (
                <i
                  style={{
                    height: `${(day.count / top) * 100}%`,
                    animationDelay: `${index * 12}ms`,
                  }}
                />
              )}
            </span>
          ))}
          {average < 0.1 ? null : (
            <span
              className="stats-bars-average"
              style={{ bottom: `${(average / top) * 100}%` }}
              aria-hidden="true"
            >
              <span>average {oneDecimal.format(average)}</span>
            </span>
          )}
        </div>
        <p className="stats-bars-axis" aria-hidden="true">
          <span>{dayOf(first.date, today)}</span>
          <span>Today</span>
        </p>
      </div>
      <figcaption id={readout} className="stats-readout" aria-live="polite">
        {picked !== undefined
          ? said(picked)
          : `${chapters(span.chapters)}, ${usual(span)}. The best day was ${weekdayName.format(
              noon(span.best.date),
            )} ${dayOf(span.best.date, today)}, with ${span.best.count}.`}
      </figcaption>
    </figure>
  );
}

const PARTS = {
  morning: "in the morning",
  afternoon: "in the afternoon",
  evening: "in the evening",
  night: "at night",
} as const;

/** A pace in words: "1.4 chapters a day", or "a chapter every 3 days" when it is under one. */
const paceOf = (perDay: number) =>
  perDay >= 1 ? `${oneDecimal.format(perDay)} chapters a day` : everyDays(perDay, "a chapter");

/** What was found in the reading, a sentence each; until there is any, what will be. */
function FindingList({
  books,
  findings,
  today,
}: {
  books: readonly Book[];
  findings: Findings;
  today: string;
}) {
  const { time, weekday, book, pace } = findings;
  const ends = [
    pace?.book == null
      ? null
      : `${bookName(books, pace.book.code)} is finished around ${dayOf(pace.book.date, today)}`,
    pace?.testament == null
      ? null
      : `the ${pace.testament.name} around ${dayOf(pace.testament.date, today)}`,
  ].filter((end) => end !== null);
  if (time === null && weekday === null && book === null && pace === null) {
    return (
      <p className="stats-finding-none">
        After a week or two of reading this says when in the day you read most, which book you have
        read most in, and when it is finished at your pace.
      </p>
    );
  }
  return (
    <ul className="stats-findings">
      {time === null ? null : (
        <li>
          <strong>You read most {PARTS[time.part]}:</strong> on {time.days} of your {days(time.of)}{" "}
          of reading.
        </li>
      )}
      {weekday === null ? null : (
        <li>
          <strong>
            {/* The 5th of January 2026 was a Monday. */}
            {weekdayName.format(new Date(2026, 0, 5 + weekday.day))} is the day you read most:
          </strong>{" "}
          {weekday.days} of your {days(weekday.of)} of reading.
        </li>
      )}
      {book === null ? null : (
        <li>
          <strong>{bookName(books, book.code)} is the book you have read most in:</strong>{" "}
          {chapters(book.chapters)}.
        </li>
      )}
      {pace === null ? null : (
        <li>
          <strong>At the pace of the last 30 days,</strong> {paceOf(pace.perDay)},{" "}
          {ends.join(" and ")}.
        </li>
      )}
    </ul>
  );
}

/** What the reader has made, as plain counts: only what there is some of. */
function Made({
  notes,
  highlights,
  verses,
  whole,
}: {
  notes: number;
  highlights: readonly { colour: Colour }[];
  verses: number;
  whole: number;
}) {
  const pane = usePane();
  const coloured = COLOURS.map((colour) => ({
    colour,
    verses: highlights.filter((highlight) => highlight.colour === colour).length,
  })).filter((each) => each.verses > 0);
  if (notes + highlights.length + verses + whole === 0) return null;
  return (
    <section className="home-panel" aria-labelledby="stats-made">
      <h2 id="stats-made" className="home-heading">
        What you have made
      </h2>
      <div className="home-figures stats-made">
        {notes === 0 ? null : (
          <Figure value={count.format(notes)} label={notes === 1 ? "note" : "notes"} />
        )}
        {highlights.length === 0 ? null : (
          <p className="home-figure">
            <span className="home-figure-value">{count.format(highlights.length)}</span>
            <span className="home-figure-label">
              {highlights.length === 1 ? "verse highlighted" : "verses highlighted"}
            </span>
            {coloured.length < 2 ? null : (
              <span className="stats-colours">
                {coloured.map((each) => (
                  <span key={each.colour}>
                    <i className="swatch" data-colour={each.colour} aria-hidden="true" />
                    <span className="sr-only">{each.colour}: </span>
                    {count.format(each.verses)}
                  </span>
                ))}
              </span>
            )}
          </p>
        )}
        {verses === 0 ? null : (
          <Figure
            value={count.format(verses)}
            label={verses === 1 ? "verse starred" : "verses starred"}
          />
        )}
        {whole === 0 ? null : (
          <Figure
            value={count.format(whole)}
            label={whole === 1 ? "chapter starred" : "chapters starred"}
          />
        )}
      </div>
      {notes + verses + whole === 0 ? null : (
        <button type="button" className="home-more" onClick={() => showPlace("yours", pane.id)}>
          Favourites and notes are on Yours
        </button>
      )}
    </section>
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

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <p className="home-figure">
      <span className="home-figure-value">{value}</span>
      <span className="home-figure-label">{label}</span>
    </p>
  );
}
