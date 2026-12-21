import { versesAsText } from "./selection";
import type { Book, Chapter, Favourite, ReadChapter } from "./types";

/*
 * Recall: short questions on what the reader has read, to help it stay. Which book a verse is
 * from, and who said it, drawn from the chapters marked read; and a favourite verse to say by
 * heart, shown by the first letters of its words. Nothing is scored or kept: a question is
 * asked, answered and gone.
 */

/**
 * Who speaks in the Bible (data/speakers.json, made by scripts/speakers.mjs from Glyssen's
 * list): `names`, those who speak most first; by book, `said`, the verses wholly one speaker's
 * words as [chapter, verse, name], and `speak`, who speaks in the book, most often first.
 */
export interface Speakers {
  names: string[];
  books: Record<string, { said: [number, number, number][]; speak: number[] }>;
}

/** The speakers, loaded the first time a question needs them. */
export const loadSpeakers = (): Promise<Speakers> =>
  import("./data/speakers.json").then((data) => data.default as unknown as Speakers);

/** A verse in its place. */
export interface VersePlace {
  book: string;
  chapter: number;
  verse: number;
  /** The last verse, for a passage of more than one. */
  to: number;
}

export type Question =
  | {
      kind: "book";
      place: VersePlace;
      text: string;
      /** Four book codes, one of them the verse's, in the order to offer them. */
      choices: string[];
    }
  | {
      kind: "who";
      place: VersePlace;
      text: string;
      /** Who said it. */
      speaker: string;
      /** Four names, one of them the speaker's, in the order to offer them. */
      choices: string[];
    }
  | { kind: "heart"; place: VersePlace; text: string };

/** How many words a verse must have to ask which book it is from, and how many at most. */
const FEWEST_WORDS = 8;
const MOST_WORDS = 60;
/** The most verses of a favourite passage to learn by heart at once. */
const HEART_VERSES = 2;

/** The text of verses `from` to `to` of a chapter, without verse numbers or headings. */
export function passageText(chapter: Chapter, from: number, to: number): string {
  return versesAsText(chapter.verses, from, to, "")
    .split("\n")
    .slice(1)
    .map((line) => (from === to ? line : line.replace(/^\d+ /, "")))
    .join(" ");
}

/** Each word as its first letter, with the marks around it: "For God so loved the world," is
 * "F G s l t w,". */
export function initials(text: string): string {
  return text
    .split(/\s+/)
    .filter((word) => word !== "")
    .map((word) => word.replace(/^(\P{L}*)(\p{L})[\p{L}'’-]*/u, "$1$2"))
    .join(" ");
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let at = copy.length - 1; at > 0; at--) {
    const other = Math.floor(random() * (at + 1));
    [copy[at], copy[other]] = [copy[other] as T, copy[at] as T];
  }
  return copy;
}

/**
 * The books to choose from: the right one and three others, those the reader has read from
 * first, then others of the same testament, then any.
 */
export function bookChoices(
  right: string,
  books: readonly Book[],
  read: readonly ReadChapter[],
  random: () => number,
): string[] {
  const readBooks = new Set(read.map((entry) => entry.book));
  const group = books.find((book) => book.code === right)?.group;
  const others = books.filter((book) => book.code !== right);
  const pool = [
    ...shuffled(
      others.filter((book) => readBooks.has(book.code)),
      random,
    ),
    ...shuffled(
      others.filter((book) => !readBooks.has(book.code) && book.group === group),
      random,
    ),
    ...shuffled(others, random),
  ].map((book) => book.code);
  const chosen = [...new Set(pool)].slice(0, 3);
  return shuffled([right, ...chosen], random);
}

/**
 * The names to choose from: the speaker and three others, from those who speak most in the same
 * book, then from those who speak most in the Bible.
 */
export function speakerChoices(
  speaker: number,
  book: string,
  speakers: Speakers,
  random: () => number,
): string[] {
  const near = (speakers.books[book]?.speak ?? []).filter((name) => name !== speaker).slice(0, 6);
  const far = speakers.names.slice(0, 12).map((_, at) => at);
  const chosen = [...new Set([...shuffled(near, random), ...shuffled(far, random)])]
    .filter((name) => name !== speaker)
    .slice(0, 3);
  return shuffled([speaker, ...chosen], random).flatMap((name) => speakers.names[name] ?? []);
}

/** "Who said this?" on a verse of a chapter read that is wholly one speaker's words. */
async function whoQuestion(
  read: readonly ReadChapter[],
  speakers: Speakers,
  load: (book: string, chapter: number) => Promise<Chapter>,
  random: () => number,
): Promise<Question | null> {
  const said = (entry: ReadChapter) =>
    (speakers.books[entry.book]?.said ?? []).filter(([chapter]) => chapter === entry.chapter);
  const chapters = shuffled(
    read.filter((entry) => said(entry).length > 0),
    random,
  ).slice(0, 3);
  for (const entry of chapters) {
    const lines = said(entry);
    const [, verse, speaker] = lines[Math.floor(random() * lines.length)] ?? [];
    const name = speaker === undefined ? undefined : speakers.names[speaker];
    if (verse === undefined || speaker === undefined || name === undefined) continue;
    try {
      const text = passageText(await load(entry.book, entry.chapter), verse, verse);
      if (text === "") continue;
      return {
        kind: "who",
        place: { book: entry.book, chapter: entry.chapter, verse, to: verse },
        text,
        speaker: name,
        choices: speakerChoices(speaker, entry.book, speakers, random),
      };
    } catch {
      // A chapter this translation does not have: try another.
    }
  }
  return null;
}

/** A verse of a chapter long enough to tell its book by, but not too long to read at a glance. */
export function pickVerse(
  chapter: Chapter,
  random: () => number,
): { verse: number; text: string } | null {
  const fitting = chapter.verses.flatMap((verse) => {
    const text = passageText(chapter, verse.number, verse.number);
    const words = text.split(" ").length;
    return words >= FEWEST_WORDS && words <= MOST_WORDS ? [{ verse: verse.number, text }] : [];
  });
  return fitting[Math.floor(random() * fitting.length)] ?? null;
}

/**
 * The next question: a favourite to say by heart one time in three, when there are favourite
 * verses; otherwise, half the time, who said a verse of a chapter read, when `speakers` are
 * given and one was read; and otherwise which book a verse of a chapter read is from. Null when
 * nothing read gives one.
 */
export async function nextQuestion(
  books: readonly Book[],
  read: readonly ReadChapter[],
  favourites: readonly Favourite[],
  load: (book: string, chapter: number) => Promise<Chapter>,
  random: () => number = Math.random,
  speakers: Speakers | null = null,
): Promise<Question | null> {
  const verses = favourites.filter((favourite) => favourite.verse !== null);
  if (verses.length > 0 && (read.length === 0 || random() < 1 / 3)) {
    const favourite = verses[Math.floor(random() * verses.length)];
    if (favourite?.verse != null) {
      const starred = (verse: number) =>
        verses.some(
          (other) =>
            other.book === favourite.book &&
            other.chapter === favourite.chapter &&
            other.verse === verse,
        );
      // A favourite passage is learnt from its start, a verse or two at a time.
      let from = favourite.verse;
      while (starred(from - 1)) from -= 1;
      let to = from;
      while (to - from + 1 < HEART_VERSES && starred(to + 1)) to += 1;
      try {
        const chapter = await load(favourite.book, favourite.chapter);
        const text = passageText(chapter, from, to);
        if (text !== "") {
          const place = { book: favourite.book, chapter: favourite.chapter, verse: from, to };
          return { kind: "heart", place, text };
        }
      } catch {
        // Not in this translation: ask which book instead.
      }
    }
  }

  const known = new Set(books.map((book) => book.code));
  const here = read.filter((entry) => known.has(entry.book));
  if (speakers !== null && random() < 1 / 2) {
    const who = await whoQuestion(here, speakers, load, random);
    if (who !== null) return who;
  }
  const chapters = shuffled(here, random).slice(0, 3);
  for (const entry of chapters) {
    try {
      const found = pickVerse(await load(entry.book, entry.chapter), random);
      if (found === null) continue;
      return {
        kind: "book",
        place: { book: entry.book, chapter: entry.chapter, verse: found.verse, to: found.verse },
        text: found.text,
        choices: bookChoices(entry.book, books, read, random),
      };
    } catch {
      // A chapter this translation does not have: try another.
    }
  }
  return null;
}
