import { timesGoneOver } from "./byHeart";
import { bookName } from "./navigation";
import { localDate } from "./progress";
import { rowReached, streakOf } from "./streak";
import type { Book, ByHeart, Location, ReadChapter } from "./types";

/*
 * The milestones of reading: a ladder from the first chapter to the whole Bible, so that one is
 * always near. Nothing of them is stored: they are worked out from the chapters read and when, and
 * from the verses gone over by heart, so they follow the reader between devices with those. The
 * days of reading are days kept, by a chapter read or by verses gone over by heart, and a day
 * missed takes nothing from them. The days in a row are the streak's (streak.ts): a row can end,
 * but one reached stays reached. Each has a block print of its own, named by its id (src/art).
 */

export type MilestoneId =
  | "first-chapter"
  | "first-book"
  | "gospel"
  | "days-7"
  | "row-7"
  | "row-30"
  | "days-40"
  | "chapters-50"
  | "by-heart"
  | "chapters-100"
  | "days-100"
  | "row-100"
  | "books-10"
  | "psalms"
  | "law"
  | "new-testament"
  | "chapters-500"
  | "days-365"
  | "row-365"
  | "bible";

/**
 * Each one's name, what it is for, and the line said when it is reached. The least first: of
 * several reached by one chapter, the last is the one said most of.
 */
const WORDS: Record<MilestoneId, readonly [name: string, about: string, said: string]> = {
  "first-chapter": [
    "The first chapter",
    "Mark a chapter as read at its foot.",
    "Every reading starts with one.",
  ],
  "first-book": [
    "The first book finished",
    "Every chapter of one book, whichever it is.",
    "Read from its first chapter to its last.",
  ],
  gospel: [
    "A Gospel finished",
    "Every chapter of Matthew, Mark, Luke or John.",
    "The whole story, as one of the four tells it.",
  ],
  "days-7": [
    "7 days of reading",
    "Seven days on which you read a chapter or went over verses by heart, in a row or not.",
    "Seven days with the Bible open.",
  ],
  "row-7": [
    "7 days in a row",
    "Seven days running. One day of rest in any seven does not end a row.",
    "A week, day after day.",
  ],
  "row-30": [
    "30 days in a row",
    "Thirty days running. One day of rest in any seven does not end a row.",
    "A month, day after day.",
  ],
  "days-40": [
    "40 days of reading",
    "Forty days on which you read a chapter or went over verses by heart, in a row or not.",
    "As long as Moses was on the mountain.",
  ],
  "chapters-50": [
    "50 chapters",
    "Fifty chapters marked as read, in any books.",
    "Fifty chapters, one at a time.",
  ],
  "by-heart": [
    "A verse by heart",
    "One verse gone over five times by heart.",
    "It goes with you now.",
  ],
  "chapters-100": [
    "100 chapters",
    "A hundred chapters marked as read, in any books.",
    "A hundred chapters lie behind you.",
  ],
  "days-100": [
    "100 days of reading",
    "A hundred days on which you read a chapter or went over verses by heart, in a row or not.",
    "A hundred days with the Bible open.",
  ],
  "row-100": [
    "100 days in a row",
    "A hundred days running. One day of rest in any seven does not end a row.",
    "A hundred days, day after day.",
  ],
  "books-10": [
    "10 books finished",
    "Ten books read from beginning to end.",
    "Ten books, each to its last chapter.",
  ],
  psalms: ["The Psalms", "Every one of the psalms.", "Every psalm, from the first to the last."],
  law: [
    "The Law",
    "Every chapter of Genesis, Exodus, Leviticus, Numbers and Deuteronomy.",
    "From the beginning to the edge of the promised land.",
  ],
  "new-testament": [
    "The New Testament",
    "Every chapter from Matthew to Revelation.",
    "From Matthew to Revelation.",
  ],
  "chapters-500": [
    "500 chapters",
    "Five hundred chapters marked as read, in any books.",
    "Five hundred chapters lie behind you.",
  ],
  "days-365": [
    "365 days of reading",
    "As many days as a year has, on which you read a chapter or went over verses by heart.",
    "A year's worth of days.",
  ],
  "row-365": [
    "365 days in a row",
    "A year of days running. One day of rest in any seven does not end a row.",
    "A whole year, day after day.",
  ],
  bible: [
    "The whole Bible",
    "Every chapter of the Old and New Testaments.",
    "From the first page to the last.",
  ],
};

/** Every milestone, the least first. */
export const ORDER = Object.keys(WORDS) as MilestoneId[];

export const milestoneName = (id: MilestoneId): string => WORDS[id][0];
/** What a milestone is for, as a sentence. */
export const milestoneAbout = (id: MilestoneId): string => WORDS[id][1];
/** The quiet line said when it is reached. */
export const milestoneSaid = (id: MilestoneId): string => WORDS[id][2];

export interface Reached {
  id: MilestoneId;
  /** When it was reached. */
  at: number;
  /** The book that reached it, for the first book and the Gospel. */
  book: string | null;
}

export interface Ahead {
  id: MilestoneId;
  /** How far off it is, in what it counts: chapters, days, books, or times a verse is gone over. */
  left: number;
  /** How much of the way is behind, from 0 to 1. */
  share: number;
  /** The book nearest its end, for the first book and the Gospel. */
  book: string | null;
}

export interface Milestones {
  /** In the order they were reached. */
  reached: Reached[];
  /** Every one not yet reached, the nearest first. */
  ahead: Ahead[];
  /** The nearest one to read towards; null once every one is reached. */
  next: Ahead | null;
}

/** A book read from beginning to end, and when its last chapter was. */
export interface BookRead {
  book: Book;
  at: number;
}

/** The verses learnt by heart, as far as a milestone asks. */
type Deck = readonly Pick<ByHeart, "gone_over" | "due">[];

const GOSPELS = new Set(["MAT", "MRK", "LUK", "JHN"]);
const LAW = new Set(["GEN", "EXO", "LEV", "NUM", "DEU"]);
/** How often a verse is gone over before it is by heart: by then it is said with no help. */
const BY_HEART = 5;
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

/** How a milestone stands: reached at `at`, or `left` off, which is about `near` chapters or days. */
interface Standing extends Ahead {
  at: number;
  near: number;
}

/** Every milestone this translation and this reader are offered, in no order. */
function standingsOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  now: number,
  rows: boolean,
  deck: Deck,
): Standing[] {
  const shelf = shelfOf(books, read);
  const all = [...read].sort((a, b) => a.read - b.read);
  const has = new Map(books.map((book) => [book.code, new Set(book.chapters)]));
  const counted = all.filter((entry) => has.get(entry.book)?.has(entry.chapter) === true);
  // When each day of reading began, in order. Any chapter read makes a day, as on home, and so
  // do verses gone over by heart.
  const keeping = [...read, ...timesGoneOver(deck)];
  const began = new Map<string, number>();
  for (const entry of [...keeping].sort((a, b) => a.read - b.read)) {
    const date = localDate(entry.read);
    if (!began.has(date)) began.set(date, entry.read);
  }
  const days = [...began.values()];
  const row = streakOf(keeping, now).days;
  const sum = (those: typeof shelf) => those.reduce((total, { left }) => total + left, 0);

  const states: Standing[] = [];
  const add = (
    id: MilestoneId,
    at: number,
    left: number,
    share: number,
    book: string | null = null,
    near = left,
  ) => states.push({ id, at, left, share: left === 0 ? 1 : share, book, near });
  const count = (id: MilestoneId, times: readonly number[], goal: number) =>
    add(id, times[goal - 1] ?? 0, Math.max(0, goal - times.length), times.length / goal);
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
    if (found === undefined) return;
    const { book, at, left } = found;
    add(id, at, left, (book.chapters.length - left) / book.chapters.length, book.code);
  };
  /** Every one of `those` read through. */
  const every = (id: MilestoneId, those: typeof shelf) => {
    if (those.length === 0) return;
    const chapters = those.reduce((total, { book }) => total + book.chapters.length, 0);
    add(id, Math.max(...those.map(({ at }) => at)), sum(those), (chapters - sum(those)) / chapters);
  };
  /** So many books read through, whichever they are. */
  const shelved = (id: MilestoneId, goal: number) => {
    // A translation of fewer books is not offered it.
    if (shelf.length < goal) return;
    const done = shelf.filter(({ left }) => left === 0).sort((a, b) => a.at - b.at);
    const begun = shelf
      .filter(({ left, at }) => left > 0 && at > 0)
      .sort((a, b) => a.left - b.left);
    const fresh = shelf.filter(({ at }) => at === 0);
    const left = Math.max(0, goal - done.length);
    // What there is to read for it: the books begun, the nearest their end first, and then
    // books of the usual length. (The shortest would make it look nearer than it is.)
    const usual = sum(fresh) / Math.max(1, fresh.length);
    const near = sum(begun.slice(0, left)) + Math.max(0, left - begun.length) * usual;
    add(id, done[goal - 1]?.at ?? 0, left, done.length / goal, null, Math.round(near));
  };
  /** That many days in a row, once: a row that ended later takes nothing back. */
  const inRow = (id: MilestoneId, goal: number) => {
    if (!rows) return;
    const date = rowReached(keeping, goal);
    if (date === null) add(id, 0, goal - row, row / goal);
    else add(id, began.get(date) ?? 0, 0, 1);
  };

  const times = counted.map((entry) => entry.read);
  const among = (codes: ReadonlySet<string>) => shelf.filter(({ book }) => codes.has(book.code));
  const testament = (group: Book["group"]) => shelf.filter(({ book }) => book.group === group);
  const [old, later] = [testament("old_testament"), testament("new_testament")];
  const law = among(LAW);

  count("first-chapter", times, 1);
  count("chapters-50", times, 50);
  count("chapters-100", times, 100);
  count("chapters-500", times, 500);
  one("first-book", shelf);
  shelved("books-10", 10);
  count("days-7", days, 7);
  count("days-40", days, 40);
  count("days-100", days, 100);
  count("days-365", days, 365);
  inRow("row-7", 7);
  inRow("row-30", 30);
  inRow("row-100", 100);
  inRow("row-365", 365);
  one("gospel", among(GOSPELS));
  every("psalms", among(new Set(["PSA"])));
  // The Law is its five books: a translation with only some of them is not offered it.
  every("law", law.length === LAW.size ? law : []);
  every("new-testament", later);
  // The whole Bible is both testaments: a New Testament alone is not called that.
  every("bible", old.length > 0 && later.length > 0 ? [...old, ...later] : []);
  // The verse gone over most often, and the first to have been gone over often enough.
  const most = Math.max(0, ...deck.map((verse) => verse.gone_over.length));
  const known = deck.flatMap((verse) => verse.gone_over[BY_HEART - 1] ?? []);
  const at = known.length > 0 ? Math.min(...known) : 0;
  add("by-heart", at, BY_HEART - Math.min(most, BY_HEART), most / BY_HEART);
  return states;
}

/** Those not reached, the nearest first: the fewest chapters or days off. */
const aheadOf = (states: readonly Standing[]): Standing[] =>
  states.filter(({ left }) => left > 0).sort((a, b) => a.near - b.near || byOrder(a, b));

/**
 * `now` is for the days in a row: whether the row still stands, and so how far the next is.
 * Without `rows` the milestones that are days in a row are left out, reached or ahead, as for a
 * reader who has the days in a row left out.
 * `deck` is the verses learnt by heart: going over them keeps a day, and is a milestone of its own.
 */
export function milestonesOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  now: number,
  rows = true,
  deck: Deck = [],
): Milestones {
  const states = standingsOf(books, read, now, rows, deck);
  const ahead = aheadOf(states).map(({ id, left, share, book }) => ({ id, left, share, book }));
  // A verse by heart is read towards only by a reader who has taken one up.
  const learns = deck.some((verse) => verse.due !== null || verse.gone_over.length > 0);
  return {
    reached: states
      .filter(({ left }) => left === 0)
      .sort((a, b) => a.at - b.at || byOrder(a, b))
      .map(({ id, at, book }) => ({ id, at, book })),
    ahead,
    next: ahead.find(({ id }) => learns || id !== "by-heart") ?? null,
  };
}

const figure = new Intl.NumberFormat("en-GB");
const more = (left: number, one: string, many: string) =>
  `${figure.format(left)} more ${left === 1 ? one : many}`;
const chapters = (left: number) => more(left, "chapter", "chapters");

/** How far off a milestone is, in words: "3 more days of reading". */
export function howFar(ahead: Ahead, books: readonly Book[]): string {
  const { id, left } = ahead;
  if (id === "first-chapter") return "Mark a chapter as read at its foot";
  if (id === "by-heart")
    return `Go over a verse ${left === BY_HEART ? `${left} times` : more(left, "time", "times")}`;
  if (id === "books-10") return more(left, "book", "books");
  if (id.startsWith("days-")) return `${more(left, "day", "days")} of reading`;
  if (id.startsWith("row-")) return `${more(left, "day", "days")} in a row`;
  return ahead.book === null
    ? chapters(left)
    : `${chapters(left)} of ${bookName(books, ahead.book)}`;
}

/** How far a milestone is and what it is, in one line: "3 more chapters to 50". */
export function howNear(ahead: Ahead, books: readonly Book[]): string {
  // One that counts is known by its figure; one that is a part of the Bible, by its name.
  const figures = /\d+$/.exec(ahead.id)?.[0];
  const name = milestoneName(ahead.id).replace(" finished", "");
  const goal = figures ?? `finish ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
  return `${howFar(ahead, books)} to ${goal}`;
}

/** What marking a chapter read came to. */
export interface Finished {
  /** How many chapters of its book are read, this one among them, of how many. */
  read: number;
  total: number;
  /** The milestones it reached, the greatest first. */
  milestones: Reached[];
  /** The nearest milestone a chapter brings nearer, once this one is read; null once all are reached. */
  next: Ahead | null;
  /** Whether `next` is near enough, and nearer for this chapter, to be said when none was reached. */
  near: boolean;
  /** The days in a row, as they were and as they are, when it is the first chapter read today. */
  streak: { from: number; days: number; rest: number } | null;
}

/** How near, in chapters or days, the next milestone is said by a chapter that reached none. */
const NEAR = 5;

/**
 * How far the book of a chapter just marked read has come, and the milestones the chapter reached.
 * `read` may or may not have the chapter yet (the notebook is written after the screen changes);
 * `now` is when it was marked, for when it has not. Null for a book the translation lacks.
 * `deck` and `rows` are as for `milestonesOf`.
 */
export function finishedOf(
  books: readonly Book[],
  read: readonly ReadChapter[],
  place: Location,
  now: number,
  deck: Deck = [],
  rows = true,
): Finished | null {
  const book = books.find((candidate) => candidate.code === place.book);
  if (book === undefined) return null;
  const here = (entry: ReadChapter) => entry.book === place.book && entry.chapter === place.chapter;
  const before = read.filter((entry) => !here(entry));
  const after = [
    ...before,
    read.find(here) ?? { book: place.book, chapter: place.chapter, read: now },
  ];
  const was = new Map(
    standingsOf(books, before, now, rows, deck).map((state) => [state.id, state]),
  );
  const is = standingsOf(books, after, now, rows, deck);
  // No chapter brings a verse by heart nearer.
  const next = aheadOf(is).find(({ id }) => id !== "by-heart");
  const kept = timesGoneOver(deck);
  const [had, has] = [streakOf([...before, ...kept], now), streakOf([...after, ...kept], now)];
  const mine = new Set(after.filter((entry) => entry.book === book.code).map((e) => e.chapter));
  return {
    read: book.chapters.filter((chapter) => mine.has(chapter)).length,
    total: book.chapters.length,
    milestones: is
      .filter(({ id, left }) => left === 0 && was.get(id)?.left !== 0)
      .sort((a, b) => byOrder(b, a))
      .map(({ id, at, book }) => ({ id, at, book })),
    next:
      next === undefined
        ? null
        : { id: next.id, left: next.left, share: next.share, book: next.book },
    near: next !== undefined && next.near <= NEAR && next.near < (was.get(next.id)?.near ?? 0),
    streak: had.today || !has.today ? null : { from: had.days, days: has.days, rest: has.rest },
  };
}
