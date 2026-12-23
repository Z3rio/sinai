import type { Book, Location } from "./types";

export interface Neighbours {
  previous: Location | null;
  next: Location | null;
}

/**
 * The chapters before and after `here`, crossing into the neighbouring book when needed.
 *
 * Steps through each book's own list of chapters, because a book need not start at chapter 1
 * or run without gaps.
 */
export function neighbours(books: readonly Book[], here: Location): Neighbours {
  const index = books.findIndex((book) => book.code === here.book);
  const book = books[index];
  if (book === undefined) {
    return { previous: null, next: null };
  }

  const position = book.chapters.indexOf(here.chapter);
  // A chapter missing from the list still has a sensible place: between its neighbours.
  const before =
    position === -1
      ? book.chapters.filter((c) => c < here.chapter).at(-1)
      : book.chapters[position - 1];
  const after =
    position === -1 ? book.chapters.find((c) => c > here.chapter) : book.chapters[position + 1];

  let previous: Location | null = null;
  if (before !== undefined) {
    previous = { book: book.code, chapter: before };
  } else {
    const prior = books[index - 1];
    const last = prior?.chapters.at(-1);
    if (prior !== undefined && last !== undefined) {
      previous = { book: prior.code, chapter: last };
    }
  }

  let next: Location | null = null;
  if (after !== undefined) {
    next = { book: book.code, chapter: after };
  } else {
    const following = books[index + 1];
    const first = following?.chapters[0];
    if (following !== undefined && first !== undefined) {
      next = { book: following.code, chapter: first };
    }
  }

  return { previous, next };
}

export function bookName(books: readonly Book[], code: string): string {
  return books.find((book) => book.code === code)?.name ?? code;
}

/** A book's name as it stands before a chapter's number: one of the Psalms is "Psalm 23". */
export function chapterBook(books: readonly Book[], code: string): string {
  const name = bookName(books, code);
  return name === "Psalms" ? "Psalm" : name;
}
