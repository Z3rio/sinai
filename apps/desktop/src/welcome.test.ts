import { describe, expect, it } from "vitest";
import type { Book } from "./types";
import { BEGINS, startFrom } from "./welcome";

const book = (code: string, first: number, last: number): Book => ({
  code,
  name: code,
  group: "new_testament",
  chapters: Array.from({ length: last - first + 1 }, (_, at) => first + at),
});

const books = [book("MRK", 1, 16), book("JHN", 1, 21)];
const stopped = { book: "JHN", chapter: 3 };

describe("startFrom", () => {
  it("begins a reader new to the Bible with Mark, until they have read a chapter", () => {
    expect(startFrom(books, stopped, true, 0)).toEqual(BEGINS);
    expect(startFrom(books, stopped, true, 1)).toEqual(stopped);
  });

  it("leaves everyone else where the text stands", () => {
    expect(startFrom(books, stopped, false, 0)).toEqual(stopped);
    expect(startFrom(books, stopped, null, 0)).toEqual(stopped);
  });

  it("stays where the text stands in a translation without Mark 1", () => {
    expect(startFrom([book("JHN", 1, 21)], stopped, true, 0)).toEqual(stopped);
    expect(startFrom([book("MRK", 2, 16)], stopped, true, 0)).toEqual(stopped);
  });
});
