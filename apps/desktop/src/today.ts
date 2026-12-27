// Today: the short list home opens on. What is on it, and what of it is done, is worked out
// here from what the notebook already holds: the chapters read with their times, the plan
// followed, the favourites, highlights and notes. Only two things are kept besides, on this
// device: that the verse for the day was opened, and that the reader's own words were. They tick
// their rows; the days in a row (`streak.ts`) are counted from the chapters read alone.

import { create } from "zustand";
import DAILY from "./data/daily.json";
import type { Showing } from "./film";
import { neighbours } from "./navigation";
import { addDays, countedIn, daysBetween, standingOf } from "./plans";
import { type FavouritePassage, favouritePassages, localDate } from "./progress";
import { recall, remember } from "./remember";
import type {
  Book,
  Chapter,
  Favourite,
  FollowedPlan,
  Highlighted,
  Location,
  Note,
  ReadChapter,
  ReadingPlan,
  WatchedChapter,
} from "./types";

/** Words read in a minute, to say how long a chapter takes. */
export const WORDS_A_MINUTE = 220;

/** A piece of text that is a word: it has a letter or a digit in it. */
const WORD = /[\p{Alphabetic}\p{N}]/u;

/**
 * The words of a chapter's text, without its headings. A full stop that stands as a run of text
 * of its own, after a word tagged with its Strong's number, is none. The core counts the same
 * way to spread a plan for a day of so many minutes (`words` in `crates/core/src/content.rs`):
 * change them together, and their tests, which count the same pieces.
 */
export function wordsIn(chapter: Pick<Chapter, "verses">): number {
  let words = 0;
  for (const verse of chapter.verses) {
    for (const node of verse.nodes) {
      if ("text" in node && !("heading" in node))
        words += node.text.split(/\s+/).filter((piece) => WORD.test(piece)).length;
    }
  }
  return words;
}

/** The minutes so many words take to read: never none. */
export const minutesFor = (words: number): number => Math.max(1, Math.ceil(words / WORDS_A_MINUTE));

const placeKey = (place: Location) => `${place.book} ${place.chapter}`;

/** The chapters marked read on a day, the latest first, as the notebook lists them. */
export const readOn = (read: readonly ReadChapter[], date: string): ReadChapter[] =>
  read.filter((entry) => localDate(entry.read) === date);

// ---------- The next reading ----------

export interface NextReading {
  /** The chapter to open. */
  target: Location;
  /** All there is to read: what is left of the plan's day, or the one chapter. */
  chapters: Location[];
  /** The plan it comes from, with its day from 1. */
  plan: { id: string; day: number; days: number } | null;
}

/**
 * What to read next: the reading of the plan followed, as far as it is not read, else the
 * chapter the reader stopped in, or the one after it once that is read. Null where the
 * translation has no such chapter.
 */
export function nextReading(
  books: readonly Book[],
  stopped: Location,
  read: readonly ReadChapter[],
  following: { plan: ReadingPlan; followed: FollowedPlan } | null,
  today: string,
): NextReading | null {
  if (following !== null) {
    const { plan, followed } = following;
    const standing = standingOf(plan, followed.start, today, countedIn(followed, read));
    const unread = standing.reading.filter((item) => !item.read);
    const target = unread[0];
    if (!standing.finished && target !== undefined) {
      return {
        target: { book: target.book, chapter: target.chapter },
        chapters: unread.map(({ book, chapter }) => ({ book, chapter })),
        plan: { id: plan.id, day: standing.next + 1, days: plan.days.length },
      };
    }
  }
  const done = read.some(
    (entry) => entry.book === stopped.book && entry.chapter === stopped.chapter,
  );
  const next = neighbours(books, stopped).next;
  const target = done && next !== null ? next : stopped;
  const book = books.find((candidate) => candidate.code === target.book);
  if (book?.chapters.includes(target.chapter) !== true) return null;
  return { target, chapters: [target], plan: null };
}

// ---------- A verse for the day ----------

/** Verses of one chapter, by the King James Version's numbers. */
export interface DayVerse extends Location {
  from: number;
  to: number;
}

/** Reads `JHN 3:16` or `PSA 23:1-3`. */
export function parseVerse(reference: string): DayVerse | null {
  const found = /^([1-3A-Z]{3}) (\d+):(\d+)(?:-(\d+))?$/.exec(reference);
  if (found === null) return null;
  const [, book = "", chapter, from, to = from] = found;
  return { book, chapter: Number(chapter), from: Number(from), to: Number(to) };
}

/**
 * The verse for a date written `2026-12-24`: the same for everyone, every year, from the list in
 * `data/daily.json`, which is keyed by month and day (`12-24`, with `02-29`). The iPhone's widget
 * reads the same file, so its shape is fixed: one reference to a day, in one chapter, short
 * enough for a lock screen (about 160 letters in the King James Version) and the same verse
 * under that number in every bundled Bible. The Swedish one counts the title of many psalms as
 * their first verse, so those psalms are left out.
 */
export function verseFor(date: string): DayVerse | null {
  const reference = (DAILY as Record<string, string>)[date.slice(5)];
  return reference === undefined ? null : parseVerse(reference);
}

// ---------- Something of the reader's own ----------

/** A highlight, a favourite or a note the reader made on an earlier day. */
export type Own =
  | { kind: "highlight" | "favourite"; passage: FavouritePassage; at: number }
  | { kind: "note"; note: Note; at: number };

const ownKey = (own: Own) =>
  own.kind === "note"
    ? `note ${own.note.id}`
    : `${own.kind} ${placeKey(own.passage)}:${own.passage.from ?? 0}`;

/**
 * One thing of the reader's own to bring back on a date: the same all day, another the next.
 * What was made on the day itself is not from before, so it waits. Null when there is nothing.
 */
export function ownFor(
  date: string,
  mine: {
    highlights: readonly Highlighted[];
    favourites: readonly Favourite[];
    notes: readonly Note[];
  },
): Own | null {
  const highlights = mine.highlights.map(({ book, chapter, verse, marked }) => ({
    book,
    chapter,
    verse,
    added: marked,
  }));
  const all: Own[] = [
    ...favouritePassages(highlights).map(
      (passage): Own => ({ kind: "highlight", passage, at: passage.added }),
    ),
    ...favouritePassages(mine.favourites).map(
      (passage): Own => ({ kind: "favourite", passage, at: passage.added }),
    ),
    ...mine.notes
      .filter((note) => `${note.title ?? ""}${note.body}`.trim() !== "")
      .map((note): Own => ({ kind: "note", note, at: note.created })),
  ]
    .filter((own) => localDate(own.at) < date)
    .sort((a, b) => a.at - b.at || ownKey(a).localeCompare(ownKey(b)));
  // A step that is no divisor of any likely count, so one day's is far from the next day's.
  const day = daysBetween("2000-01-01", date);
  return all[(((day * 7919) % all.length) + all.length) % all.length] ?? null;
}

// ---------- A film ----------

/**
 * The film to offer on a day: one watched that day, so it stays on the list as done, else the
 * first not watched yet. Null when every film is watched.
 */
export function filmFor(
  films: readonly Showing[],
  watched: readonly WatchedChapter[],
  date: string,
): { film: Showing; done: boolean } | null {
  const today = new Set(watched.filter((film) => localDate(film.watched) === date).map(placeKey));
  const ever = new Set(watched.map(placeKey));
  const done = films.find((film) => today.has(placeKey(film)));
  if (done !== undefined) return { film: done, done: true };
  const film = films.find((candidate) => !ever.has(placeKey(candidate)));
  return film === undefined ? null : { film, done: false };
}

// ---------- A day of so many minutes ----------

/**
 * Today's rows shared out for a reader who has said how long a day may take: those that count
 * for the day, which together keep to `time`, and those that do not fit and wait below for a
 * reader with more of it. The reading counts whatever it takes, as the day is made of it (with
 * no reading, the first row does); after it each row counts if it still fits, so a short one may
 * count where a longer one before it does not. A row still being counted (`minutes` null) is in
 * neither yet, and neither are the rows after it, nor any row while the reading is: what it
 * takes decides where they go, and a row must not change places under the reader.
 */
export function fitted<T extends { id: string; minutes: number | null }>(
  rows: readonly T[],
  time: number,
): [counted: T[], more: T[]] {
  const lead = rows.find((row) => row.id === "read") ?? rows[0];
  if (lead === undefined) return [[], []];
  if (lead.minutes === null) return [[lead], []];
  let used = lead.minutes;
  const counted: T[] = [];
  const more: T[] = [];
  for (const row of rows) {
    if (row === lead) counted.push(row);
    else if (row.minutes === null) break;
    else if (used + row.minutes <= time) {
      used += row.minutes;
      counted.push(row);
    } else more.push(row);
  }
  return [counted, more];
}

// ---------- What was opened ----------

/** The rows that count once opened: nothing in the notebook says they were. */
export type OpenedRow = "verse" | "own";

/** What was opened on this device, by date. Only the last week is kept. */
export type Opened = Partial<Record<string, OpenedRow[]>>;

export const wasOpened = (opened: Opened, date: string, row: OpenedRow): boolean =>
  opened[date]?.includes(row) === true;

/** `opened` with `row` opened on `date`, and the days of more than a week before let go. */
export function withOpened(opened: Opened, date: string, row: OpenedRow): Opened {
  const from = addDays(date, -6);
  const kept = Object.fromEntries(Object.entries(opened).filter(([day]) => day >= from));
  return { ...kept, [date]: [...new Set([...(kept[date] ?? []), row])] };
}

/** What `recall` gave back, if it is what `withOpened` wrote. */
function stored(): Opened {
  const found = recall<unknown>("today");
  if (typeof found !== "object" || found === null) return {};
  return Object.fromEntries(
    Object.entries(found).filter(([, rows]) => Array.isArray(rows)),
  ) as Opened;
}

interface OpenedState {
  opened: Opened;
  /** Notes that a row was opened on `date`. */
  open: (date: string, row: OpenedRow) => void;
}

export const useOpened = create<OpenedState>()((set, get) => ({
  opened: stored(),
  open(date, row) {
    if (wasOpened(get().opened, date, row)) return;
    const opened = withOpened(get().opened, date, row);
    remember("today", opened);
    set({ opened });
  },
}));
