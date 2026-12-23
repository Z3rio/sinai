import type { Book, Location } from "./types";

export interface JumpTarget {
  book: Book;
  chapter: number;
  /** The verse asked for, if one was. */
  verse?: number;
  /** The last verse of a range such as `jn 3:16-18`. */
  to?: number;
}

/** Short forms people type that are neither the start of a book's name nor of its code. */
const ALIASES: Record<string, string> = {
  jn: "JHN",
  mt: "MAT",
  mk: "MRK",
  lk: "LUK",
  ps: "PSA",
  sos: "SNG",
  song: "SNG",
  phil: "PHP",
};

const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** True when every letter of `needle` appears in `haystack` in order, starting at its start. */
function abbreviates(needle: string, haystack: string): boolean {
  if (needle[0] !== haystack[0]) return false;
  let at = 0;
  for (const letter of needle) {
    at = haystack.indexOf(letter, at);
    if (at === -1) return false;
    at += 1;
  }
  return true;
}

/** A typed reference, taken apart: `1 john 4:8-9` is `1john`, 4, 8 and 9. */
function parse(query: string) {
  const match =
    /^\s*(\d?\s*\p{L}.*?)?\s*(\d+)?(?:\s*[\s:.,]\s*(\d+)(?:\s*[-\u2013\u2014]\s*(\d+))?)?\s*$/u.exec(
      query,
    );
  if (match === null) return null;
  const number = (text: string | undefined) =>
    text === undefined || Number(text) === 0 ? undefined : Number(text);
  const verse = number(match[3]);
  const last = number(match[4]);
  return {
    name: key(match[1] ?? ""),
    chapter: number(match[2]),
    verse,
    to: verse !== undefined && last !== undefined && last > verse ? last : undefined,
  };
}

/** The books `name` may mean, best first, each with how good a match it is: 0 is the best. */
function booksCalled(books: readonly Book[], name: string): { book: Book; rank: number }[] {
  const ranked: { book: Book; rank: number; order: number }[] = [];
  books.forEach((book, order) => {
    const bookKey = key(book.name);
    let rank: number;
    if (ALIASES[name] === book.code) rank = 0;
    else if (bookKey.startsWith(name)) rank = 1;
    else if (book.code.toLowerCase().startsWith(name)) rank = 2;
    else if (abbreviates(name, bookKey)) rank = 3;
    else return;
    ranked.push({ book, rank, order });
  });
  return ranked.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/**
 * The place nearest to a chapter that is not there, for a reference `jump` finds nothing for:
 * `john 25` is John 21. Only for a book that is named plainly, not guessed from a few letters.
 */
export function nearest(
  books: readonly Book[],
  query: string,
  here: Location,
): { book: Book; chapter: number; asked: number } | null {
  const asked = parse(query);
  if (asked?.chapter === undefined) return null;
  const book =
    asked.name === ""
      ? books.find((candidate) => candidate.code === here.book)
      : booksCalled(books, asked.name).find(({ rank }) => rank < 3)?.book;
  const first = book?.chapters[0];
  if (book === undefined || first === undefined) return null;
  const wanted = asked.chapter;
  const chapter = book.chapters.reduce(
    (best, one) => (Math.abs(one - wanted) < Math.abs(best - wanted) ? one : best),
    first,
  );
  return { book, chapter, asked: wanted };
}

/**
 * Finds where a typed reference such as `jn 3`, `psalm23`, `1 john 4:8`, `jn 3 16-18` or `3:16`
 * should go.
 *
 * A number alone means a chapter of the book being read. In a book of one chapter, such as
 * Jude, a number alone means a verse, as people write it. Whether the chapter has the verse is
 * left to the reader to find out: the chapter is opened either way. Results are ordered best
 * match first, then by the order of the canon.
 */
export function jump(
  books: readonly Book[],
  query: string,
  here: Location,
  limit = 8,
): JumpTarget[] {
  const asked = parse(query);
  if (asked === null) return [];
  const { name, chapter, verse, to } = asked;

  /** Where a book goes, or nothing if it lacks the chapter. */
  const target = (book: Book): JumpTarget | null => {
    const first = book.chapters[0];
    if (first === undefined) return null;
    if (chapter === undefined) return { book, chapter: first };
    if (verse === undefined && book.chapters.length === 1 && chapter !== first) {
      return { book, chapter: first, verse: chapter };
    }
    if (!book.chapters.includes(chapter)) return null;
    return verse === undefined
      ? { book, chapter }
      : to === undefined
        ? { book, chapter, verse }
        : { book, chapter, verse, to };
  };

  if (name === "") {
    const book = books.find((candidate) => candidate.code === here.book);
    const found = book === undefined || chapter === undefined ? null : target(book);
    return found === null ? [] : [found];
  }

  const targets: JumpTarget[] = [];
  for (const { book } of booksCalled(books, name)) {
    const found = target(book);
    if (found !== null) targets.push(found);
    if (targets.length === limit) break;
  }
  return targets;
}
