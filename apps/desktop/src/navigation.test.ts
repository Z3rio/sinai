import { describe, expect, it } from "vitest";
import { neighbours } from "./navigation";
import type { Book } from "./types";

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i);

const books: Book[] = [
  { code: "LUK", name: "Luke", group: "new_testament", chapters: range(1, 24) },
  { code: "JHN", name: "John", group: "new_testament", chapters: range(1, 21) },
  { code: "ACT", name: "Acts", group: "new_testament", chapters: range(1, 28) },
  { code: "ESG", name: "Esther (Greek)", group: "deuterocanon", chapters: [10, 11, 12, 14, 15] },
  { code: "WIS", name: "Wisdom", group: "deuterocanon", chapters: range(1, 19) },
];

describe("neighbours", () => {
  it("moves within a book", () => {
    expect(neighbours(books, { book: "JHN", chapter: 3 })).toEqual({
      previous: { book: "JHN", chapter: 2 },
      next: { book: "JHN", chapter: 4 },
    });
  });

  it("crosses into the neighbouring books", () => {
    expect(neighbours(books, { book: "JHN", chapter: 1 }).previous).toEqual({
      book: "LUK",
      chapter: 24,
    });
    expect(neighbours(books, { book: "JHN", chapter: 21 }).next).toEqual({
      book: "ACT",
      chapter: 1,
    });
  });

  it("follows a book's own chapter list when it skips or starts late", () => {
    expect(neighbours(books, { book: "ACT", chapter: 28 }).next).toEqual({
      book: "ESG",
      chapter: 10,
    });
    expect(neighbours(books, { book: "ESG", chapter: 12 })).toEqual({
      previous: { book: "ESG", chapter: 11 },
      next: { book: "ESG", chapter: 14 },
    });
    expect(neighbours(books, { book: "ESG", chapter: 10 }).previous).toEqual({
      book: "ACT",
      chapter: 28,
    });
    expect(neighbours(books, { book: "WIS", chapter: 1 }).previous).toEqual({
      book: "ESG",
      chapter: 15,
    });
  });

  it("stops at the ends of the module", () => {
    expect(neighbours(books, { book: "LUK", chapter: 1 }).previous).toBeNull();
    expect(neighbours(books, { book: "WIS", chapter: 19 }).next).toBeNull();
  });
});
