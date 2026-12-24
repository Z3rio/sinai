import { describe, expect, it } from "vitest";
import { booksRead, finishedOf, howFar, milestonesOf } from "./milestones";
import type { Book, ReadChapter } from "./types";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "OBA", name: "Obadiah", group: "old_testament", chapters: [1] },
  { code: "MRK", name: "Mark", group: "new_testament", chapters: [1, 2] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [1, 2, 3] },
  { code: "TOB", name: "Tobit", group: "deuterocanon", chapters: [1] },
];

const at = (date: string) => new Date(`${date}T12:00`).getTime();
const read = (book: string, chapter: number, date: string): ReadChapter => ({
  book,
  chapter,
  read: at(date),
});
const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id);

describe("milestonesOf", () => {
  it("has nothing reached before a chapter is read, and the first chapter ahead", () => {
    const { reached, next } = milestonesOf(books, []);
    expect(reached).toEqual([]);
    expect(next).toEqual({ id: "first-chapter", left: 1, book: null });
  });

  it("dates the first chapter by the earliest read", () => {
    const { reached } = milestonesOf(books, [
      read("GEN", 2, "2026-12-20"),
      read("GEN", 1, "2026-12-18"),
    ]);
    expect(reached).toEqual([{ id: "first-chapter", at: at("2026-12-18"), book: null }]);
  });

  it("dates a book by its last chapter, and the first book by the first one finished", () => {
    const { reached } = milestonesOf(books, [
      read("JHN", 1, "2026-12-01"),
      read("JHN", 2, "2026-12-02"),
      read("OBA", 1, "2026-12-09"),
      read("MRK", 1, "2026-12-03"),
      read("MRK", 2, "2026-12-04"),
    ]);
    expect(reached).toEqual([
      { id: "first-chapter", at: at("2026-12-01"), book: null },
      { id: "first-book", at: at("2026-12-04"), book: "MRK" },
      { id: "gospel", at: at("2026-12-04"), book: "MRK" },
    ]);
  });

  it("counts a book outside the two testaments as a book, and as nothing more", () => {
    const { reached } = milestonesOf(books, [read("TOB", 1, "2026-12-01")]);
    expect(ids(reached)).toEqual(["first-chapter", "first-book"]);
  });

  it("counts days on which a chapter was read, in a row or not", () => {
    const days = ["01-03", "01-04", "02-11", "03-01", "03-02", "06-30"];
    const six = days.map((day, index) => read("PSA", index + 1, `2026-${day}`));
    expect(ids(milestonesOf(books, six).reached)).toEqual([]);
    expect(milestonesOf(books, six).next).toEqual({ id: "first-chapter", left: 1, book: null });

    const seven = [...six, read("GEN", 1, "2026-12-24"), read("GEN", 2, "2026-12-24")];
    const { reached } = milestonesOf(books, seven);
    expect(reached).toContainEqual({ id: "days-7", at: at("2026-12-24"), book: null });
  });

  it("reaches 100 chapters at the hundredth read", () => {
    const psalms: Book = {
      code: "PSA",
      name: "Psalms",
      group: "old_testament",
      chapters: Array.from({ length: 150 }, (_, index) => index + 1),
    };
    const hundred = Array.from({ length: 100 }, (_, index) => ({
      book: "PSA",
      chapter: index + 1,
      read: at("2026-01-01") + index * 60_000,
    }));
    const { reached, next } = milestonesOf([psalms], hundred);
    expect(reached.at(-1)).toEqual({ id: "chapters-100", at: hundred[99]?.read, book: null });
    expect(milestonesOf([psalms], hundred.slice(0, 99)).next).toEqual({
      id: "chapters-100",
      left: 1,
      book: null,
    });
    // A book of psalms alone has no Gospel, New Testament or whole Bible to offer.
    expect(next).toEqual({ id: "days-7", left: 6, book: null });
  });

  it("reaches the New Testament and the whole Bible when their last chapter is read", () => {
    const all = [
      read("MRK", 1, "2026-01-01"),
      read("MRK", 2, "2026-01-02"),
      read("JHN", 1, "2026-01-03"),
      read("JHN", 2, "2026-01-04"),
      read("JHN", 3, "2026-01-05"),
      read("GEN", 1, "2026-02-01"),
      read("GEN", 2, "2026-02-02"),
      read("GEN", 3, "2026-02-03"),
      read("OBA", 1, "2026-02-04"),
    ];
    const { reached, next } = milestonesOf(books, all);
    expect(reached).toContainEqual({ id: "new-testament", at: at("2026-01-05"), book: null });
    // Without the Apocrypha, which Tobit stands for here.
    expect(reached).toContainEqual({ id: "bible", at: at("2026-02-04"), book: null });
    expect(next).toEqual({ id: "days-40", left: 31, book: null });
  });

  it("does not call a New Testament alone the whole Bible", () => {
    const later = books.filter((book) => book.group === "new_testament");
    const all = later.flatMap((book) =>
      book.chapters.map((chapter) => read(book.code, chapter, "2026-01-01")),
    );
    expect(ids(milestonesOf(later, all).reached)).toEqual([
      "first-chapter",
      "first-book",
      "gospel",
      "new-testament",
    ]);
  });

  it("puts the nearest one ahead, and says how far it is", () => {
    const some = [read("JHN", 1, "2026-12-01"), read("JHN", 2, "2026-12-02")];
    const { next } = milestonesOf(books, some);
    expect(next).toEqual({ id: "first-book", left: 1, book: "JHN" });
    expect(next === null ? "" : howFar(next, books)).toBe("1 more chapter of John");
    expect(howFar({ id: "days-7", left: 3, book: null }, books)).toBe("3 more days of reading");
    expect(howFar({ id: "bible", left: 1189, book: null }, books)).toBe("1,189 more chapters");
  });
});

describe("booksRead", () => {
  it("lists the books read through, in the Bible's order, and only those", () => {
    const some = [
      read("MRK", 2, "2026-12-04"),
      read("MRK", 1, "2026-12-03"),
      read("OBA", 1, "2026-12-09"),
      read("GEN", 1, "2026-12-10"),
      // Not a chapter this translation has.
      read("GEN", 9, "2026-12-11"),
    ];
    expect(booksRead(books, some).map(({ book, at }) => [book.code, at])).toEqual([
      ["OBA", at("2026-12-09")],
      ["MRK", at("2026-12-04")],
    ]);
  });
});

describe("finishedOf", () => {
  const now = at("2026-12-24");

  it("says how far the book has come, the chapter counted whether or not it is recorded", () => {
    const before = [read("GEN", 1, "2026-12-20")];
    const place = { book: "GEN", chapter: 2 };
    expect(finishedOf(books, before, place, now)).toEqual({ read: 2, total: 3, milestone: null });
    expect(finishedOf(books, [...before, read("GEN", 2, "2026-12-24")], place, now)).toEqual({
      read: 2,
      total: 3,
      milestone: null,
    });
  });

  it("names the milestone the chapter reached, and the greatest of several", () => {
    expect(finishedOf(books, [], { book: "GEN", chapter: 1 }, now)?.milestone).toEqual({
      id: "first-chapter",
      at: now,
      book: null,
    });
    // The first book finished is a Gospel: the Gospel is the one said.
    const mark = finishedOf(
      books,
      [read("MRK", 1, "2026-12-20")],
      { book: "MRK", chapter: 2 },
      now,
    );
    expect(mark).toEqual({ read: 2, total: 2, milestone: { id: "gospel", at: now, book: "MRK" } });
  });

  it("says a milestone once: not for the next chapter, nor for a second Gospel", () => {
    const mark = [read("MRK", 1, "2026-12-20"), read("MRK", 2, "2026-12-21")];
    expect(finishedOf(books, mark, { book: "GEN", chapter: 1 }, now)?.milestone).toBeNull();
    const john = [...mark, read("JHN", 1, "2026-12-22"), read("JHN", 2, "2026-12-23")];
    expect(finishedOf(books, john, { book: "JHN", chapter: 3 }, now)).toEqual({
      read: 3,
      total: 3,
      milestone: { id: "new-testament", at: now, book: null },
    });
  });

  it("has nothing to say of a book the translation lacks", () => {
    expect(finishedOf(books, [], { book: "SIR", chapter: 1 }, now)).toBeNull();
  });
});
