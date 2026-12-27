import { describe, expect, it } from "vitest";
import {
  addDays,
  byBook,
  dayInWords,
  daysBetween,
  lasting,
  planName,
  standingOf,
  startForToday,
  startKeepingPlace,
  stepFrom,
} from "./plans";
import type { Book, ReadingPlan } from "./types";

/** Five days of John, two or three chapters a day. */
const john: ReadingPlan = {
  id: "john",
  days: [
    [1, 2],
    [3, 4, 5],
    [6, 7],
    [8, 9],
    [10, 11],
  ].map((day) => day.map((chapter) => ({ book: "JHN", chapter }))),
};

const read = (...chapters: number[]) => chapters.map((chapter) => ({ book: "JHN", chapter }));

describe("dates", () => {
  it("counts whole days, over months, years and a change of clocks", () => {
    expect(daysBetween("2026-12-20", "2026-12-20")).toBe(0);
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(daysBetween("2027-03-27", "2027-03-30")).toBe(3);
    expect(daysBetween("2026-12-20", "2026-12-18")).toBe(-2);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});

describe("standing in a plan", () => {
  it("gives today's reading on the day the calendar has reached", () => {
    const standing = standingOf(john, "2026-12-19", "2026-12-20", read(1, 2, 3));
    expect(standing).toMatchObject({ next: 1, today: 1, done: 1, ahead: 0, behind: false });
    expect(standing.todayDone).toBe(false);
    expect(standing.reading.map((item) => [item.chapter, item.read])).toEqual([
      [3, true],
      [4, false],
      [5, false],
    ]);
  });

  it("says when today's reading is done, and how far ahead the reader is", () => {
    const doneToday = standingOf(john, "2026-12-20", "2026-12-20", read(1, 2));
    expect(doneToday).toMatchObject({ next: 1, today: 0, todayDone: true, ahead: 0 });

    const ahead = standingOf(john, "2026-12-20", "2026-12-20", read(1, 2, 3, 4, 5, 6, 7));
    expect(ahead).toMatchObject({ next: 3, todayDone: true, ahead: 2, behind: false });
  });

  it("counts chapters read before the plan began", () => {
    const standing = standingOf(john, "2026-12-20", "2026-12-20", read(1, 2, 3, 4, 5));
    expect(standing.done).toBe(2);
    expect(standing.ahead).toBe(1);
  });

  it("is behind without counting a debt, and moving the start makes the next day today's", () => {
    const standing = standingOf(john, "2026-12-10", "2026-12-20", read(1, 2));
    expect(standing).toMatchObject({ next: 1, today: 10, behind: true, ahead: 0 });

    const moved = startForToday(standing, "2026-12-20");
    expect(moved).toBe("2026-12-19");
    expect(standingOf(john, moved, "2026-12-20", read(1, 2))).toMatchObject({
      next: 1,
      today: 1,
      behind: false,
    });
  });

  it("finishes when every day is read, in any order", () => {
    const all = read(11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1);
    const standing = standingOf(john, "2026-12-01", "2026-12-20", all);
    expect(standing).toMatchObject({ finished: true, behind: false, ahead: 0, done: 5 });
    expect(standing.reading).toEqual([]);
  });

  it("treats a start still to come as the first day", () => {
    expect(standingOf(john, "2026-12-21", "2026-12-20", [])).toMatchObject({
      next: 0,
      today: 0,
      behind: false,
    });
  });
});

describe("the way on from a chapter", () => {
  const at = (chapter: number) => ({ book: "JHN", chapter });

  it("goes through the day and on to the next one", () => {
    expect(stepFrom(john, read(1, 2), at(3))).toEqual({ day: 1, dayRead: false, next: at(4) });
    // A chapter passed by unmarked is not gone back to, and one already read is passed over.
    expect(stepFrom(john, read(1, 2, 5), at(4))).toEqual({ day: 1, dayRead: false, next: at(6) });
    expect(stepFrom(john, read(1, 2, 3, 4, 5), at(5))).toEqual({
      day: 1,
      dayRead: true,
      next: at(6),
    });
  });

  it("goes where the plan goes, not on in the book", () => {
    const steps: ReadingPlan = {
      id: "steps",
      days: [[{ book: "MRK", chapter: 16 }], [{ book: "GEN", chapter: 1 }]],
    };
    expect(stepFrom(steps, [], { book: "MRK", chapter: 16 })?.next).toEqual({
      book: "GEN",
      chapter: 1,
    });
  });

  it("leaves a chapter from another day to the book's own order, and ends with the plan", () => {
    expect(stepFrom(john, read(1, 2), at(8))).toBeNull();
    expect(stepFrom(john, read(1, 2, 3, 4, 5), at(1))).toBeNull();
    const all = read(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
    expect(stepFrom(john, all, at(11))).toEqual({ day: 4, dayRead: true, next: null });
  });
});

describe("a day's chapters", () => {
  it("are grouped by book in their order", () => {
    const day = [
      { book: "PSA", chapter: 1 },
      { book: "PSA", chapter: 2 },
      { book: "PRO", chapter: 1 },
    ];
    expect(byBook(day).map((group) => [group.book, group.chapters.length])).toEqual([
      ["PSA", 2],
      ["PRO", 1],
    ]);
  });

  it("are put in words, a run as a range and one psalm as a psalm", () => {
    const names = { PSA: "Psalms", LUK: "Luke" };
    const books = Object.entries(names).map(
      ([code, name]): Book => ({ code, name, group: "old_testament", chapters: [1] }),
    );
    const day = (...chapters: number[]) => chapters.map((chapter) => ({ book: "PSA", chapter }));
    expect(dayInWords(books, [...day(8), { book: "LUK", chapter: 9 }])).toBe("Psalm 8, Luke 9");
    expect(dayInWords(books, day(1, 2, 5))).toBe("Psalms 1–2, 5");
  });
});

describe("a plan made for a day of so many minutes", () => {
  /** The same chapters of John, a chapter a day. */
  const slower: ReadingPlan = {
    id: "john",
    days: john.days.flat().map((chapter) => [chapter]),
  };
  const today = "2026-12-27";

  it("is named without its length, and says how long it then runs", () => {
    expect(planName("bible-year", null)).toBe("The Bible in a year");
    expect(planName("bible-year", 10)).toBe("The whole Bible");
    expect(planName("first-steps-30", 10)).toBe("First steps");
    expect(planName("from-a-newer-app", 10)).toBe("Reading plan");

    expect(lasting(1)).toBe("1 day");
    expect(lasting(45)).toBe("45 days");
    expect(lasting(116)).toBe("about 4 months");
    expect(lasting(365)).toBe("about a year");
    expect(lasting(492)).toBe("about 16 months");
    expect(lasting(730)).toBe("about 2 years");
    expect(lasting(911)).toBe("about 2½ years");
    expect(lasting(1189)).toBe("about 3½ years");
  });

  it("keeps the reader's place: the next day is today's", () => {
    // Day 2 of five is today's, and its first chapter of three is read: seven days at the
    // slower pace, where the chapters read put the reader on day 4.
    const start = addDays(today, -1);
    const before = standingOf(john, start, today, read(1, 2, 3));
    const after = standingOf(slower, start, today, read(1, 2, 3));
    expect([before.next, after.next]).toEqual([1, 3]);
    const moved = startKeepingPlace(before, after, today);
    expect(moved).toBe(addDays(today, -3));
    const now = standingOf(slower, moved, today, read(1, 2, 3));
    expect([now.next, now.today, now.behind, now.todayDone]).toEqual([3, 3, false, false]);
  });

  it("leaves today's reading done where it was done, and brings a reader behind to today", () => {
    // Today's two chapters are read: at the slower pace the next day is tomorrow's.
    const done = standingOf(john, today, today, read(1, 2));
    expect(done.todayDone).toBe(true);
    const tomorrow = startKeepingPlace(done, standingOf(slower, today, today, read(1, 2)), today);
    expect(standingOf(slower, tomorrow, today, read(1, 2)).todayDone).toBe(true);

    // Four days gone and one read: nothing says how far behind, before or after.
    const start = addDays(today, -4);
    const behind = standingOf(john, start, today, read(1, 2));
    expect(behind.behind).toBe(true);
    const moved = startKeepingPlace(behind, standingOf(slower, start, today, read(1, 2)), today);
    const now = standingOf(slower, moved, today, read(1, 2));
    expect([now.behind, now.next, now.today]).toEqual([false, 2, 2]);
  });
});
