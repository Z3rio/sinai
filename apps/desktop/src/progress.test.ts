import { describe, expect, it } from "vitest";
import { favouritePassages, firstUnread, localDate, progressOf } from "./progress";
import type { Book } from "./types";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [1, 2] },
];

const at = (date: string) => new Date(`${date}T12:00`).getTime();

describe("progressOf", () => {
  it("counts chapters read in each part, and only those the translation has", () => {
    const progress = progressOf(
      books,
      [
        { book: "GEN", chapter: 1, read: at("2026-12-18") },
        { book: "JHN", chapter: 2, read: at("2026-12-19") },
        { book: "TOB", chapter: 1, read: at("2026-12-19") },
        { book: "GEN", chapter: 9, read: at("2026-12-19") },
      ],
      at("2026-12-20"),
    );
    expect(progress.all).toEqual({ read: 2, total: 5 });
    expect(progress.sections.map((tally) => [tally.section.id, tally.read, tally.total])).toEqual([
      ["law", 1, 3],
      ["gospels", 1, 2],
    ]);
  });

  it("keeps a streak through a day not yet read in, and counts the week by day", () => {
    const read = [
      { book: "GEN", chapter: 1, read: at("2026-12-17") },
      { book: "GEN", chapter: 2, read: at("2026-12-18") },
      { book: "GEN", chapter: 3, read: at("2026-12-19") },
      { book: "JHN", chapter: 1, read: at("2026-12-19") },
      { book: "JHN", chapter: 2, read: at("2026-12-10") },
    ];
    const progress = progressOf(books, read, at("2026-12-20"));
    expect(progress.streak).toBe(3);
    expect(progress.days).toBe(4);
    expect(progress.week.map((day) => day.count)).toEqual([0, 0, 0, 1, 1, 2, 0]);
    expect(progress.week.at(-1)?.date).toBe("2026-12-20");

    // Two days without reading break it.
    expect(progressOf(books, read, at("2026-12-21")).streak).toBe(0);
  });

  it("writes local dates", () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59).getTime())).toBe("2026-01-05");
  });
});

describe("favouritePassages", () => {
  it("joins verses that follow on, and puts the latest first", () => {
    expect(
      favouritePassages([
        { book: "JHN", chapter: 3, verse: 16, added: 1 },
        { book: "JHN", chapter: 3, verse: 17, added: 5 },
        { book: "JHN", chapter: 3, verse: 19, added: 2 },
        { book: "PSA", chapter: 23, verse: null, added: 3 },
      ]),
    ).toEqual([
      { book: "JHN", chapter: 3, from: 16, to: 17, added: 5 },
      { book: "PSA", chapter: 23, from: null, to: null, added: 3 },
      { book: "JHN", chapter: 3, from: 19, to: 19, added: 2 },
    ]);
  });
});

describe("firstUnread", () => {
  it("finds the first chapter not read, or none", () => {
    expect(firstUnread(books[0] as Book, new Set([1]))).toBe(2);
    expect(firstUnread(books[1] as Book, new Set([1, 2]))).toBeNull();
  });
});
