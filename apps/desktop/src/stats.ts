// Stats: what the reading comes to. Everything is worked out from the chapters read and when
// they were marked, so nothing of its own is stored and it is the same on every device. A
// chapter read again keeps only its latest time, so a day's count is the chapters last read then.

import { booksRead } from "./milestones";
import { addDays, daysBetween } from "./plans";
import { localDate } from "./progress";
import { streakOf } from "./streak";
import type { Book, ReadChapter } from "./types";

/** A local date, as `2026-12-24`, and the chapters marked read on it. */
export interface DayCount {
  date: string;
  count: number;
}

/** How many chapters were marked read on each local date. */
export function chaptersByDay(read: readonly ReadChapter[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const entry of read) {
    const date = localDate(entry.read);
    days.set(date, (days.get(date) ?? 0) + 1);
  }
  return days;
}

/** The day of the week of a local date, Monday 0 to Sunday 6. */
export const weekdayOf = (date: string): number => (new Date(`${date}T00:00Z`).getUTCDay() + 6) % 7;

/** The day with the most chapters, the earliest of equals; null when none has any. */
function bestOf(days: readonly DayCount[]): DayCount | null {
  let best: DayCount | null = null;
  for (const day of days) if (day.count > (best?.count ?? 0)) best = day;
  return best;
}

function span(byDay: ReadonlyMap<string, number>, from: string, to: string): DayCount[] {
  return Array.from({ length: daysBetween(from, to) + 1 }, (_, index) => {
    const date = addDays(from, index);
    return { date, count: byDay.get(date) ?? 0 };
  });
}

// ---------- The year ----------

/** The weeks the year's calendar shows: a year and the rest of the week it began in. */
export const WEEKS = 53;

export interface Year {
  /** Every day from a Monday about a year back up to today, oldest first: a week to a column. */
  days: DayCount[];
  /** Where a month's name stands: the week, from 0, that holds its first day. */
  months: { week: number; date: string }[];
  /** The days read on, and the chapters read on them. */
  read: number;
  chapters: number;
  best: DayCount | null;
}

export function yearOf(read: readonly ReadChapter[], now: number): Year {
  const today = localDate(now);
  const days = span(
    chaptersByDay(read),
    addDays(today, -weekdayOf(today) - 7 * (WEEKS - 1)),
    today,
  );
  return {
    days,
    months: days.flatMap((day, index) =>
      day.date.endsWith("-01") ? [{ week: Math.floor(index / 7), date: day.date }] : [],
    ),
    read: days.filter((day) => day.count > 0).length,
    chapters: days.reduce((sum, day) => sum + day.count, 0),
    best: bestOf(days),
  };
}

/** What each shade of the calendar stands for, lightest first. */
export const LEVELS = ["1", "2", "3\u20134", "5 or more"] as const;

/** The shade of a day: 0 for none, then 1 to 4 as `LEVELS` names them. */
export const levelOf = (count: number): number =>
  count >= 5 ? 4 : count >= 3 ? 3 : Math.max(0, Math.min(count, 2));

// ---------- The last days ----------

export interface Span {
  /** Oldest first, ending today. */
  days: DayCount[];
  chapters: number;
  best: DayCount | null;
}

/** The last `count` days, today among them. */
export function lastDays(read: readonly ReadChapter[], now: number, count = 30): Span {
  const today = localDate(now);
  const days = span(chaptersByDay(read), addDays(today, 1 - count), today);
  return { days, chapters: days.reduce((sum, day) => sum + day.count, 0), best: bestOf(days) };
}

// ---------- The whole ----------

/** The chapters read that this translation has, as `GEN 1`. */
const readIn = (books: readonly Book[], read: readonly ReadChapter[]): Set<string> => {
  const has = new Set(
    books.flatMap((book) => book.chapters.map((chapter) => `${book.code} ${chapter}`)),
  );
  return new Set(
    read.map((entry) => `${entry.book} ${entry.chapter}`).filter((key) => has.has(key)),
  );
};

const unreadIn = (book: Book, done: ReadonlySet<string>): number =>
  book.chapters.filter((chapter) => !done.has(`${book.code} ${chapter}`)).length;

/** The books of which every chapter is read. */
export function booksFinished(books: readonly Book[], read: readonly ReadChapter[]): number {
  const done = readIn(books, read);
  return books.filter((book) => unreadIn(book, done) === 0).length;
}

/** So many minutes of reading, said roundly: "40 minutes", "1 hour", "14 hours". */
export function aboutTime(minutes: number): string {
  if (minutes < 55) return `${Math.max(5, Math.round(minutes / 5) * 5)} minutes`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

// ---------- Findings ----------

export type PartOfDay = "morning" | "afternoon" | "evening" | "night";

const partOf = (time: number): PartOfDay => {
  const hour = new Date(time).getHours();
  return hour < 5 || hour >= 22
    ? "night"
    : hour < 12
      ? "morning"
      : hour < 17
        ? "afternoon"
        : "evening";
};

/** A thing found in the reading. Each is null until there is enough to say it honestly. */
export interface Findings {
  /** The part of the day read in on the most days, out of the days read. */
  time: { part: PartOfDay; days: number; of: number } | null;
  /** The day of the week (Monday 0) read on the most, out of the days read. */
  weekday: { day: number; days: number; of: number } | null;
  /** The book the most chapters are read in. */
  book: { code: string; chapters: number } | null;
  /** The last thirty days' chapters a day, and when it finishes what is being read. */
  pace: {
    perDay: number;
    book: { code: string; date: string } | null;
    testament: { name: "Old Testament" | "New Testament"; date: string } | null;
  } | null;
}

/** Days of reading before the time of day is said, and before the day of the week is. */
const DAYS_FOR_TIME = 7;
const DAYS_FOR_WEEKDAY = 14;
/** The weeks the reading has to go back before one day of the week can be said to lead. */
const WEEKS_FOR_WEEKDAY = 4;
const CHAPTERS_FOR_BOOK = 10;
/** A pace is the last thirty days': so many chapters, on so many days, make one. */
const PACE_DAYS = 30;
const CHAPTERS_FOR_PACE = 8;
const DAYS_FOR_PACE = 4;

/** The key that leads the count, if one alone does. */
function leader<Key>(counts: ReadonlyMap<Key, number>): [Key, number] | null {
  const sorted = [...counts].sort((a, b) => b[1] - a[1]);
  const [first, second] = sorted;
  return first !== undefined && first[1] > (second?.[1] ?? 0) ? first : null;
}

const tally = <Key>(keys: Iterable<Key>): Map<Key, number> => {
  const counts = new Map<Key, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
};

export function findingsOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  now: number,
): Findings {
  const today = localDate(now);
  const dates = [...chaptersByDay(read).keys()].sort();
  const first = dates[0];

  // A day with ten chapters in the evening is one evening, not ten.
  const parts = leader(
    tally(
      [...new Set(read.map((entry) => `${localDate(entry.read)} ${partOf(entry.read)}`))].map(
        (key) => key.slice(11) as PartOfDay,
      ),
    ),
  );
  const weekdays = leader(tally(dates.map(weekdayOf)));

  const done = readIn(books, read);
  const leading = leader(tally([...done].map((key) => key.slice(0, key.indexOf(" ")))));

  const recent = lastDays(read, now, PACE_DAYS);
  const perDay = recent.chapters / PACE_DAYS;
  const steady =
    recent.chapters >= CHAPTERS_FOR_PACE &&
    recent.days.filter((day) => day.count > 0).length >= DAYS_FOR_PACE;
  const latest = read.reduce<ReadChapter | null>(
    (last, entry) => (last === null || entry.read > last.read ? entry : last),
    null,
  );
  const current = books.find((book) => book.code === latest?.book);
  const finishes = (left: number) => (left > 0 ? addDays(today, Math.ceil(left / perDay)) : null);
  const bookDate = current === undefined ? null : finishes(unreadIn(current, done));
  const testamentDate =
    current === undefined || current.group === "deuterocanon"
      ? null
      : finishes(
          books
            .filter((book) => book.group === current.group)
            .reduce((left, book) => left + unreadIn(book, done), 0),
        );

  return {
    time:
      parts !== null && dates.length >= DAYS_FOR_TIME
        ? { part: parts[0], days: parts[1], of: dates.length }
        : null,
    weekday:
      weekdays !== null &&
      first !== undefined &&
      dates.length >= DAYS_FOR_WEEKDAY &&
      daysBetween(first, today) >= 7 * WEEKS_FOR_WEEKDAY
        ? { day: weekdays[0], days: weekdays[1], of: dates.length }
        : null,
    book:
      leading !== null && done.size >= CHAPTERS_FOR_BOOK
        ? { code: leading[0], chapters: leading[1] }
        : null,
    pace:
      steady && current !== undefined && (bookDate !== null || testamentDate !== null)
        ? {
            perDay,
            book: bookDate === null ? null : { code: current.code, date: bookDate },
            testament:
              testamentDate === null
                ? null
                : {
                    name: current.group === "new_testament" ? "New Testament" : "Old Testament",
                    date: testamentDate,
                  },
          }
        : null,
  };
}

// ---------- A look back ----------

/** A month or a year, from its first day to its last. */
export interface Period {
  kind: "month" | "year";
  /** `2026-12` or `2026`: what it is told apart by. */
  id: string;
  from: string;
  to: string;
}

/** The month or the year that holds a local date. */
export function periodOf(kind: Period["kind"], date: string): Period {
  const year = date.slice(0, 4);
  if (kind === "year") return { kind, id: year, from: `${year}-01-01`, to: `${year}-12-31` };
  const id = date.slice(0, 7);
  // Four days past the 28th is always in the month after.
  const after = `${addDays(`${id}-28`, 4).slice(0, 7)}-01`;
  return { kind, id, from: `${id}-01`, to: addDays(after, -1) };
}

const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

/** A period as it is called: "2026", "December 2026". */
export const periodName = (period: Period): string =>
  period.kind === "year" ? period.id : monthAndYear.format(new Date(`${period.from}T12:00`));

/**
 * The period a look back is offered for on a date: the year from 20 December to 10 January, and
 * otherwise, in a month's first three days, the month just ended.
 */
export function offeredPeriod(today: string): Period | null {
  const month = Number(today.slice(5, 7));
  const day = Number(today.slice(8, 10));
  if (month === 12 && day >= 20) return periodOf("year", today);
  if (month === 1 && day <= 10) return periodOf("year", addDays(today, -31));
  return day <= 3 ? periodOf("month", addDays(today, -day)) : null;
}

/** What a month or a year of reading came to. */
export interface LookBack {
  period: Period;
  /** Its days, oldest first: all of them, or those up to today while it is not over. */
  days: DayCount[];
  chapters: number;
  /** The days read on. */
  read: number;
  /** The books whose last chapter was read in it. */
  books: number;
  /** Its longest row of days, as the streak counts one. */
  row: number;
  /** The days of rest in that row. */
  rest: number;
  /** The book the most chapters were read in, if one leads alone. */
  most: { code: string; chapters: number } | null;
}

export function lookBackOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  period: Period,
  today: string,
): LookBack {
  const within = (time: number) => {
    const date = localDate(time);
    return date >= period.from && date <= period.to;
  };
  const mine = read.filter((entry) => within(entry.read));
  const days = span(chaptersByDay(mine), period.from, today < period.to ? today : period.to);
  const row = streakOf(mine, 0);
  const leading = leader(
    tally([...readIn(books, mine)].map((key) => key.slice(0, key.indexOf(" ")))),
  );
  return {
    period,
    days,
    chapters: mine.length,
    read: days.filter((day) => day.count > 0).length,
    books: booksRead(books, read).filter(({ at }) => within(at)).length,
    row: row.longest,
    rest: row.longestRest,
    most: leading === null ? null : { code: leading[0], chapters: leading[1] },
  };
}

/** The days of reading a period needs before a picture of it is worth offering. */
const WORTH = { month: 5, year: 12 } as const;

/** Whether there is enough in a look back to offer it unasked. */
export const worthOffering = (back: LookBack): boolean => back.read >= WORTH[back.period.kind];

/**
 * A pace under one a day, in words: "one every 3 days", and "one a day" where it rounds to
 * that, since "every 1 days" is no way to say it.
 */
export function everyDays(perDay: number, one = "one"): string {
  const days = Math.round(1 / perDay);
  return days <= 1 ? `${one} a day` : `${one} every ${days} days`;
}
