import { SECTIONS, type Section, sectionOf } from "./sections";
import type { Book, Favourite, ReadChapter } from "./types";

/** How far the reader has come through one part of the Bible, or through all of it. */
export interface Tally {
  read: number;
  total: number;
}

export interface SectionTally extends Tally {
  section: Section;
}

/** A day of the past week and how many chapters were read on it. */
export interface Day {
  /** The local date, as `2026-12-20`. */
  date: string;
  count: number;
}

export interface Progress {
  all: Tally;
  sections: SectionTally[];
  /** Days on which at least one chapter was read. */
  days: number;
  /** Days in a row, up to today or yesterday, on which a chapter was read. */
  streak: number;
  /** The last seven days, oldest first, ending today. */
  week: Day[];
}

/** The local date of a moment, as `2026-12-20`. */
export function localDate(time: number): string {
  const day = new Date(time);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

/** The local date `days` days before `time`. */
function daysBefore(time: number, days: number): string {
  const day = new Date(time);
  day.setDate(day.getDate() - days);
  return localDate(day.getTime());
}

/** Only chapters this translation has count, so a book it lacks does not skew the figures. */
export function progressOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  now: number,
): Progress {
  const chapters = new Map(books.map((book) => [book.code, new Set(book.chapters)]));
  const counted = read.filter((entry) => chapters.get(entry.book)?.has(entry.chapter) === true);

  const sections = SECTIONS.map((section) => ({ section, read: 0, total: 0 }));
  const bySection = new Map(sections.map((tally) => [tally.section.id, tally]));
  for (const book of books) {
    const tally = bySection.get(sectionOf(book).id);
    if (tally !== undefined) tally.total += book.chapters.length;
  }
  for (const entry of counted) {
    const tally = bySection.get(sectionOf({ code: entry.book }).id);
    if (tally !== undefined) tally.read += 1;
  }

  const perDay = new Map<string, number>();
  for (const entry of read) {
    const date = localDate(entry.read);
    perDay.set(date, (perDay.get(date) ?? 0) + 1);
  }

  // A streak still stands on a day not yet read in, so it does not drop to 0 each morning.
  let streak = 0;
  let back = perDay.has(localDate(now)) ? 0 : 1;
  while (perDay.has(daysBefore(now, back))) {
    streak += 1;
    back += 1;
  }

  const week = Array.from({ length: 7 }, (_, index) => {
    const date = daysBefore(now, 6 - index);
    return { date, count: perDay.get(date) ?? 0 };
  });

  return {
    all: {
      read: counted.length,
      total: sections.reduce((sum, tally) => sum + tally.total, 0),
    },
    sections: sections.filter((tally) => tally.total > 0),
    days: perDay.size,
    streak,
    week,
  };
}

/** Favourite verses next to each other in one chapter, kept together as one passage. */
export interface FavouritePassage {
  book: string;
  chapter: number;
  /** Null for a whole chapter. */
  from: number | null;
  to: number | null;
  /** When the most recent of its verses was added. */
  added: number;
}

/** Joins favourite verses that follow on from each other; the most recently added first. */
export function favouritePassages(favourites: readonly Favourite[]): FavouritePassage[] {
  const sorted = [...favourites].sort(
    (a, b) =>
      a.book.localeCompare(b.book) || a.chapter - b.chapter || (a.verse ?? 0) - (b.verse ?? 0),
  );
  const passages: FavouritePassage[] = [];
  for (const favourite of sorted) {
    const last = passages.at(-1);
    if (
      favourite.verse !== null &&
      last !== undefined &&
      last.to !== null &&
      last.book === favourite.book &&
      last.chapter === favourite.chapter &&
      last.to + 1 === favourite.verse
    ) {
      last.to = favourite.verse;
      last.added = Math.max(last.added, favourite.added);
      continue;
    }
    passages.push({
      book: favourite.book,
      chapter: favourite.chapter,
      from: favourite.verse,
      to: favourite.verse,
      added: favourite.added,
    });
  }
  return passages.sort((a, b) => b.added - a.added);
}

/** The first chapter of a book not yet read, or null when all of it has been. */
export function firstUnread(book: Book, read: ReadonlySet<number>): number | null {
  return book.chapters.find((chapter) => !read.has(chapter)) ?? null;
}
