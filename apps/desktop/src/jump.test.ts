import { describe, expect, it } from "vitest";
import { jump, nearest } from "./jump";
import type { Book } from "./types";

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i);

const book = (code: string, name: string, last: number, first = 1): Book => ({
  code,
  name,
  group: "new_testament",
  chapters: range(first, last),
});

const books: Book[] = [
  book("PSA", "Psalms", 150),
  book("JON", "Jonah", 4),
  book("JHN", "John", 21),
  book("PHP", "Philippians", 4),
  book("PHM", "Philemon", 1),
  book("1JN", "1 John", 5),
  book("JUD", "Jude", 1),
  book("ESG", "Esther (Greek)", 16, 10),
];

const here = { book: "JHN", chapter: 1 };
const found = (query: string) =>
  jump(books, query, here).map(
    (target) =>
      `${target.book.code} ${target.chapter}` +
      (target.verse === undefined ? "" : `:${target.verse}`) +
      (target.to === undefined ? "" : `-${target.to}`),
  );

describe("jump", () => {
  it("finds a book by the start of its name and goes to the chapter given", () => {
    expect(found("john 3")).toEqual(["JHN 3"]);
    expect(found("Psalm23")).toEqual(["PSA 23"]);
    expect(found("  jo ")).toEqual(["JON 1", "JHN 1"]);
  });

  it("understands common short forms", () => {
    expect(found("jn 3")[0]).toBe("JHN 3");
    expect(found("ps 119")).toEqual(["PSA 119"]);
    expect(found("phil 2")[0]).toBe("PHP 2");
    expect(found("phm")).toEqual(["PHM 1"]);
  });

  it("keeps numbered books apart from their namesakes", () => {
    expect(found("1 john 4")).toEqual(["1JN 4"]);
    expect(found("1jn4")).toEqual(["1JN 4"]);
  });

  it("goes to a verse, or a range of verses", () => {
    expect(found("jn 3:16")[0]).toBe("JHN 3:16");
    expect(found("jn 3 16")[0]).toBe("JHN 3:16");
    expect(found("jn 3.16")[0]).toBe("JHN 3:16");
    expect(found("1 john 4:8")).toEqual(["1JN 4:8"]);
    expect(found("jn 3:16-18")[0]).toBe("JHN 3:16-18");
    expect(found("jn 3:16 \u2013 18")[0]).toBe("JHN 3:16-18");
    // A range that runs backwards is only its first verse.
    expect(found("jn 3:16-2")[0]).toBe("JHN 3:16");
    expect(found("3:16")).toEqual(["JHN 3:16"]);
  });

  it("reads a number alone in a book of one chapter as a verse", () => {
    expect(found("jude 5")).toEqual(["JUD 1:5"]);
    expect(found("jude 1")).toEqual(["JUD 1"]);
    expect(found("jude 1:5")).toEqual(["JUD 1:5"]);
  });

  it("treats a number alone as a chapter of the book being read", () => {
    expect(found("12")).toEqual(["JHN 12"]);
    expect(found("99")).toEqual([]);
  });

  it("leaves out books that do not have the chapter", () => {
    expect(found("jude 2:1")).toEqual([]);
    expect(found("jo 5")).toEqual(["JHN 5"]);
  });

  it("opens a book at its first chapter, wherever that is", () => {
    expect(found("esther")).toEqual(["ESG 10"]);
  });

  it("finds nothing for nothing", () => {
    expect(found("")).toEqual([]);
    expect(found("xyz")).toEqual([]);
  });
});

describe("nearest", () => {
  const close = (query: string) => {
    const place = nearest(books, query, here);
    return place === null ? null : `${place.book.code} ${place.chapter}, not ${place.asked}`;
  };

  it("offers the closest chapter to one that is not there", () => {
    expect(close("john 25")).toBe("JHN 21, not 25");
    expect(close("jn 25:3")).toBe("JHN 21, not 25");
    expect(close("jude 2:1")).toBe("JUD 1, not 2");
    expect(close("esther 3")).toBe("ESG 10, not 3");
    expect(close("99")).toBe("JHN 21, not 99");
  });

  it("does not guess at a book, nor at words", () => {
    expect(close("jhnn 25")).toBeNull();
    expect(close("faith 25")).toBeNull();
    expect(close("john")).toBeNull();
  });
});
