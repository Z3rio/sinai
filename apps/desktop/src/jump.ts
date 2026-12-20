import type { Book, Location } from "./types";

export interface JumpTarget {
  book: Book;
  chapter: number;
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

/**
 * Finds where a typed reference such as `jn 3`, `psalm23`, `1 john 4` or `3 16` should go.
 *
 * A number alone means a chapter of the book being read. A verse after the chapter is accepted
 * and ignored for now. Results are ordered best match first, then by the order of the canon.
 */
export function jump(
  books: readonly Book[],
  query: string,
  here: Location,
  limit = 8,
): JumpTarget[] {
  const match = /^\s*(\d?\s*[^\d\s].*?)?\s*(\d+)?(?:\s*[\s:.,]\s*\d+)?\s*$/u.exec(query);
  if (match === null) return [];
  const name = key(match[1] ?? "");
  const chapter = match[2] === undefined ? undefined : Number(match[2]);

  if (name === "") {
    const book = books.find((candidate) => candidate.code === here.book);
    return book !== undefined && chapter !== undefined && book.chapters.includes(chapter)
      ? [{ book, chapter }]
      : [];
  }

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
  ranked.sort((a, b) => a.rank - b.rank || a.order - b.order);

  const targets: JumpTarget[] = [];
  for (const { book } of ranked) {
    const first = book.chapters[0];
    if (first === undefined) continue;
    if (chapter === undefined) targets.push({ book, chapter: first });
    else if (book.chapters.includes(chapter)) targets.push({ book, chapter });
    if (targets.length === limit) break;
  }
  return targets;
}
