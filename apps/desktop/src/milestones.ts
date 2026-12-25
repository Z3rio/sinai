import { bookName } from "./navigation";
import { localDate } from "./progress";
import { type Kept, rowReached, streakOf } from "./streak";
import type { Book, Location, ReadChapter } from "./types";

/*
 * The few milestones of reading. Nothing of them is stored: they are worked out from the chapters
 * read and when, so they follow the reader between devices with the chapters. The days of reading
 * are days kept, by a chapter read or by verses gone over by heart, and a day missed takes nothing
 * from them. The days in a row are the streak's (streak.ts): a row can end, but one reached stays
 * reached.
 */

export type MilestoneId =
  | "first-chapter"
  | "first-book"
  | "gospel"
  | "days-7"
  | "row-7"
  | "row-30"
  | "days-40"
  | "chapters-100"
  | "row-100"
  | "new-testament"
  | "row-365"
  | "bible";

/** The least first: of several reached by one chapter, the last is the one said. */
const ORDER: readonly MilestoneId[] = [
  "first-chapter",
  "first-book",
  "gospel",
  "days-7",
  "row-7",
  "row-30",
  "days-40",
  "chapters-100",
  "row-100",
  "new-testament",
  "row-365",
  "bible",
];

const NAMES: Record<MilestoneId, string> = {
  "first-chapter": "The first chapter",
  "first-book": "The first book finished",
  gospel: "A Gospel finished",
  "days-7": "7 days of reading",
  "row-7": "7 days in a row",
  "row-30": "30 days in a row",
  "days-40": "40 days of reading",
  "chapters-100": "100 chapters",
  "row-100": "100 days in a row",
  "new-testament": "The New Testament",
  "row-365": "365 days in a row",
  bible: "The whole Bible",
};

export const milestoneName = (id: MilestoneId): string => NAMES[id];

export interface Reached {
  id: MilestoneId;
  /** When it was reached. */
  at: number;
  /** The book that reached it, for the first book and the Gospel. */
  book: string | null;
}

export interface Ahead {
  id: MilestoneId;
  /** How far off it is: in days for the days of reading and the rows, else in chapters. */
  left: number;
  /** The book nearest its end, for the first book and the Gospel. */
  book: string | null;
}

export interface Milestones {
  /** In the order they were reached. */
  reached: Reached[];
  /** The nearest one not yet reached; null once every one is. */
  next: Ahead | null;
}

/** A book read from beginning to end, and when its last chapter was. */
export interface BookRead {
  book: Book;
  at: number;
}

const GOSPELS = new Set(["MAT", "MRK", "LUK", "JHN"]);
const byOrder = (a: { id: MilestoneId }, b: { id: MilestoneId }) =>
  ORDER.indexOf(a.id) - ORDER.indexOf(b.id);

/** Each book with how many of its chapters are left, and when the latest was read (0: none). */
function shelfOf(books: readonly Book[], read: readonly ReadChapter[]) {
  const times = new Map<string, Map<number, number>>();
  for (const entry of read) {
    const chapters = times.get(entry.book) ?? new Map<number, number>();
    chapters.set(entry.chapter, entry.read);
    times.set(entry.book, chapters);
  }
  // Only chapters this translation has count, as on home.
  return books.map((book) => {
    const mine = book.chapters.flatMap((chapter) => times.get(book.code)?.get(chapter) ?? []);
    return { book, left: book.chapters.length - mine.length, at: Math.max(0, ...mine) };
  });
}

/** The books read from beginning to end, in the Bible's order. */
export function booksRead(books: readonly Book[], read: readonly ReadChapter[]): BookRead[] {
  return shelfOf(books, read)
    .filter(({ left }) => left === 0)
    .map(({ book, at }) => ({ book, at }));
}

/**
 * `now` is for the days in a row: whether the row still stands, and so how far the next is.
 * Without `rows` the milestones that are days in a row are left out, reached or ahead, as for a
 * reader who has the days in a row left out.
 * `kept` is the other times that keep a day: verses gone over by heart.
 */
export function milestonesOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  now: number,
  rows = true,
  kept: readonly Kept[] = [],
): Milestones {
  const shelf = shelfOf(books, read);
  const all = [...read].sort((a, b) => a.read - b.read);
  const has = new Map(books.map((book) => [book.code, new Set(book.chapters)]));
  const counted = all.filter((entry) => has.get(entry.book)?.has(entry.chapter) === true);
  // When each day of reading began, in order. Any chapter read makes a day, as on home, and so
  // do verses gone over by heart.
  const keeping = [...read, ...kept];
  const began = new Map<string, number>();
  for (const entry of [...keeping].sort((a, b) => a.read - b.read)) {
    const date = localDate(entry.read);
    if (!began.has(date)) began.set(date, entry.read);
  }
  const days = [...began.values()];
  const row = streakOf(keeping, now).days;

  const states: (Ahead & { at: number })[] = [];
  const count = (id: MilestoneId, times: readonly number[], goal: number) =>
    states.push({
      id,
      at: times[goal - 1] ?? 0,
      left: Math.max(0, goal - times.length),
      book: null,
    });
  /** One of `those` read through: the first that was, else the one begun that is nearest its end. */
  const one = (id: MilestoneId, those: typeof shelf) => {
    const done = those.filter(({ left }) => left === 0).sort((a, b) => a.at - b.at)[0];
    const begun = those.filter(({ at }) => at > 0);
    const near = (begun.length > 0 ? begun : those).reduce<(typeof shelf)[number] | undefined>(
      (best, book) => (best === undefined || book.left < best.left ? book : best),
      undefined,
    );
    const found = done ?? near;
    // A translation without such a book is not offered it.
    if (found !== undefined)
      states.push({ id, at: found.at, left: found.left, book: found.book.code });
  };
  /** Every one of `those` read through. */
  const every = (id: MilestoneId, those: typeof shelf) => {
    if (those.length === 0) return;
    states.push({
      id,
      at: Math.max(...those.map(({ at }) => at)),
      left: those.reduce((sum, { left }) => sum + left, 0),
      book: null,
    });
  };

  /** That many days in a row, once: a row that ended later takes nothing back. */
  const inRow = (id: MilestoneId, goal: number) => {
    if (!rows) return;
    const date = rowReached(keeping, goal);
    states.push({
      id,
      at: date === null ? 0 : (began.get(date) ?? 0),
      left: date === null ? goal - row : 0,
      book: null,
    });
  };

  const times = counted.map((entry) => entry.read);
  count("first-chapter", times, 1);
  one("first-book", shelf);
  one(
    "gospel",
    shelf.filter(({ book }) => GOSPELS.has(book.code)),
  );
  count("days-7", days, 7);
  inRow("row-7", 7);
  inRow("row-30", 30);
  count("days-40", days, 40);
  count("chapters-100", times, 100);
  inRow("row-100", 100);
  const testament = (group: Book["group"]) => shelf.filter(({ book }) => book.group === group);
  const [old, later] = [testament("old_testament"), testament("new_testament")];
  every("new-testament", later);
  // The whole Bible is both testaments: a New Testament alone is not called that.
  inRow("row-365", 365);
  every("bible", old.length > 0 && later.length > 0 ? [...old, ...later] : []);

  const next = states
    .filter(({ left }) => left > 0)
    .sort((a, b) => a.left - b.left || byOrder(a, b))[0];
  return {
    reached: states
      .filter(({ left }) => left === 0)
      .sort((a, b) => a.at - b.at || byOrder(a, b))
      .map(({ id, at, book }) => ({ id, at, book })),
    next: next === undefined ? null : { id: next.id, left: next.left, book: next.book },
  };
}

const figure = new Intl.NumberFormat("en-GB");
const chapters = (left: number) =>
  `${figure.format(left)} more ${left === 1 ? "chapter" : "chapters"}`;

/** How far off a milestone is, in words: "3 more days of reading". */
export function howFar(ahead: Ahead, books: readonly Book[]): string {
  switch (ahead.id) {
    case "first-chapter":
      return "Mark a chapter as read at its foot";
    case "days-7":
    case "days-40":
      return `${ahead.left} more ${ahead.left === 1 ? "day" : "days"} of reading`;
    case "row-7":
    case "row-30":
    case "row-100":
    case "row-365":
      return `${ahead.left} more ${ahead.left === 1 ? "day" : "days"} in a row`;
    case "first-book":
    case "gospel":
      return ahead.book === null
        ? chapters(ahead.left)
        : `${chapters(ahead.left)} of ${bookName(books, ahead.book)}`;
    default:
      return chapters(ahead.left);
  }
}

/** What marking a chapter read came to. */
export interface Finished {
  /** How many chapters of its book are read, this one among them, of how many. */
  read: number;
  total: number;
  /** The milestone it reached, the greatest of them if several. */
  milestone: Reached | null;
  /** The days in a row, as they were and as they are, when it is the first chapter read today. */
  streak: { from: number; days: number } | null;
}

/**
 * How far the book of a chapter just marked read has come, and the milestone the chapter reached.
 * `read` may or may not have the chapter yet (the notebook is written after the screen changes);
 * `now` is when it was marked, for when it has not. Null for a book the translation lacks.
 */
export function finishedOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  place: Location,
  now: number,
  kept: readonly Kept[] = [],
): Finished | null {
  const book = books.find((candidate) => candidate.code === place.book);
  if (book === undefined) return null;
  const here = (entry: ReadChapter) => entry.book === place.book && entry.chapter === place.chapter;
  const before = read.filter((entry) => !here(entry));
  const after = [
    ...before,
    read.find(here) ?? { book: place.book, chapter: place.chapter, read: now },
  ];
  const had = new Set(milestonesOf(books, before, now, true, kept).reached.map(({ id }) => id));
  const fresh = milestonesOf(books, after, now, true, kept).reached.filter(
    ({ id }) => !had.has(id),
  );
  const [was, is] = [streakOf([...before, ...kept], now), streakOf([...after, ...kept], now)];
  const mine = new Set(after.filter((entry) => entry.book === book.code).map((e) => e.chapter));
  return {
    read: book.chapters.filter((chapter) => mine.has(chapter)).length,
    total: book.chapters.length,
    milestone: fresh.sort(byOrder).at(-1) ?? null,
    streak: was.today || !is.today ? null : { from: was.days, days: is.days },
  };
}
