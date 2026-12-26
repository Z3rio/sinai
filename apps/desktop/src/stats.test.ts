import { describe, expect, it } from "vitest";
import {
  aboutTime,
  booksFinished,
  chaptersByDay,
  everyDays,
  findingsOf,
  lastDays,
  levelOf,
  lookBackOf,
  offeredPeriod,
  periodName,
  periodOf,
  WEEKS,
  weekdayOf,
  worthOffering,
  yearOf,
} from "./stats";
import type { Book, ReadChapter } from "./types";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: range(1, 50) },
  { code: "MRK", name: "Mark", group: "new_testament", chapters: range(1, 16) },
  { code: "JHN", name: "John", group: "new_testament", chapters: range(1, 21) },
  { code: "TOB", name: "Tobit", group: "deuterocanon", chapters: range(1, 14) },
];

const at = (date: string, hour = 12) =>
  new Date(`${date}T${String(hour).padStart(2, "0")}:00`).getTime();

/** Thursday. */
const NOW_DATE = "2026-12-24";
const NOW = at(NOW_DATE, 20);

const chapter = (book: string, number: number, date: string, hour = 12): ReadChapter => ({
  book,
  chapter: number,
  read: at(date, hour),
});

/** A chapter of `book` on each of `days` days up to `last`, from chapter 1. */
const daily = (book: string, days: number, last: string, hour = 20): ReadChapter[] => {
  const end = at(last, hour);
  return range(1, days).map((number) => ({
    book,
    chapter: number,
    read: end - (days - number) * 86_400_000,
  }));
};

describe("a pace under one a day", () => {
  it("is said by its days, and as one a day where it rounds to that", () => {
    expect(everyDays(1 / 3)).toBe("one every 3 days");
    expect(everyDays(0.5, "a chapter")).toBe("a chapter every 2 days");
    // 26 chapters in 30 days: "every 1 days" is no way to say it.
    expect(everyDays(26 / 30)).toBe("one a day");
    expect(everyDays(26 / 30, "a chapter")).toBe("a chapter a day");
  });
});

describe("chapters a day", () => {
  it("counts the chapters marked on each local date", () => {
    const days = chaptersByDay([
      chapter("GEN", 1, "2026-12-24", 1),
      chapter("GEN", 2, "2026-12-24", 23),
      chapter("GEN", 3, "2026-12-23"),
    ]);
    expect([...days]).toEqual([
      ["2026-12-24", 2],
      ["2026-12-23", 1],
    ]);
  });

  it("knows the day of the week, Monday first", () => {
    expect(weekdayOf("2026-12-21")).toBe(0);
    expect(weekdayOf("2026-12-24")).toBe(3);
    expect(weekdayOf("2026-12-27")).toBe(6);
  });

  it("gives the last thirty days, today last, with the best of them", () => {
    const recent = lastDays(
      [
        chapter("GEN", 1, "2026-12-24"),
        chapter("GEN", 2, "2026-12-10"),
        chapter("GEN", 3, "2026-12-10"),
        chapter("GEN", 4, "2026-11-24"),
      ],
      NOW,
    );
    expect(recent.days).toHaveLength(30);
    expect(recent.days[0]).toEqual({ date: "2026-11-25", count: 0 });
    expect(recent.days.at(-1)).toEqual({ date: "2026-12-24", count: 1 });
    expect(recent.chapters).toBe(3);
    expect(recent.best).toEqual({ date: "2026-12-10", count: 2 });
    expect(lastDays([], NOW).best).toBeNull();
  });
});

describe("the year", () => {
  it("runs in whole weeks from a Monday to today", () => {
    const year = yearOf([], NOW);
    expect(year.days[0]?.date).toBe("2025-12-22");
    expect(weekdayOf(year.days[0]?.date ?? "")).toBe(0);
    expect(year.days.at(-1)?.date).toBe("2026-12-24");
    // Fifty-two whole weeks, and this one up to Thursday.
    expect(year.days).toHaveLength(7 * (WEEKS - 1) + 4);
    expect(year.read).toBe(0);
    expect(year.best).toBeNull();
  });

  it("says where each month begins, and what was read", () => {
    const year = yearOf(
      [
        chapter("GEN", 1, "2026-03-01"),
        chapter("GEN", 2, "2026-03-01"),
        chapter("GEN", 3, "2026-12-24"),
        chapter("GEN", 4, "2024-01-01"),
      ],
      NOW,
    );
    expect(year.months).toHaveLength(12);
    expect(year.months[0]).toEqual({ week: 1, date: "2026-01-01" });
    expect(year.months.at(-1)).toEqual({ week: 49, date: "2026-12-01" });
    expect(year.read).toBe(2);
    expect(year.chapters).toBe(3);
    expect(year.best).toEqual({ date: "2026-03-01", count: 2 });
  });

  it("shades a day by its chapters", () => {
    expect([0, 1, 2, 3, 4, 5, 12].map(levelOf)).toEqual([0, 1, 2, 3, 3, 4, 4]);
  });
});

describe("the whole", () => {
  it("counts the books of which every chapter is read", () => {
    const read = [...daily("MRK", 16, "2026-12-24"), ...daily("JHN", 20, "2026-12-24")];
    expect(booksFinished(books, read)).toBe(1);
    expect(booksFinished(books, [])).toBe(0);
  });

  it("says a length of time roundly", () => {
    expect(aboutTime(2)).toBe("5 minutes");
    expect(aboutTime(38)).toBe("40 minutes");
    expect(aboutTime(70)).toBe("1 hour");
    expect(aboutTime(60 * 13 + 40)).toBe("14 hours");
  });
});

describe("findings", () => {
  it("says nothing of a reader who has only begun", () => {
    expect(findingsOf(books, daily("MRK", 3, "2026-12-24"), NOW)).toEqual({
      time: null,
      weekday: null,
      book: null,
      pace: null,
    });
  });

  it("finds the part of the day by days, so one long evening is one", () => {
    const read = [
      ...daily("MRK", 7, "2026-12-24", 7),
      // Ten chapters in one evening.
      ...range(1, 10).map((number) => chapter("GEN", number, "2026-12-24", 21)),
    ];
    expect(findingsOf(books, read, NOW).time).toEqual({ part: "morning", days: 7, of: 7 });
  });

  it("names no part of the day when two are level", () => {
    const read = [...daily("MRK", 4, "2026-12-24", 7), ...daily("JHN", 4, "2026-12-20", 20)];
    expect(findingsOf(books, read, NOW).time).toBeNull();
  });

  it("finds the day of the week once the reading goes back four weeks", () => {
    // Six Sundays, and nine other days of which no two fall on one day of the week thrice.
    const sundays = ["11-15", "11-22", "11-29", "12-06", "12-13", "12-20"];
    const others = ["12-01", "12-02", "12-03", "12-04", "12-05", "12-07", "12-08", "12-09"];
    const read = [...sundays, ...others].map((day, index) =>
      chapter("GEN", index + 1, `2026-${day}`),
    );
    expect(findingsOf(books, read, NOW).weekday).toEqual({ day: 6, days: 6, of: 14 });
    // The same days, all within the last four weeks, say nothing yet.
    expect(findingsOf(books, read.slice(2), NOW).weekday).toBeNull();
  });

  it("finds the book most read in, among the chapters this translation has", () => {
    const read = [
      ...daily("JHN", 6, "2026-12-24"),
      ...daily("MRK", 4, "2026-12-10"),
      chapter("SIR", 1, "2026-12-01"),
    ];
    expect(findingsOf(books, read, NOW).book).toEqual({ code: "JHN", chapters: 6 });
    expect(findingsOf(books, read.slice(0, 9), NOW).book).toBeNull();
  });

  it("says when the book and its testament are finished at the last thirty days' pace", () => {
    // A chapter a day for ten days: a third of a chapter a day over thirty.
    const { pace } = findingsOf(books, daily("MRK", 10, "2026-12-24"), NOW);
    expect(pace?.perDay).toBeCloseTo(1 / 3);
    // Six chapters of Mark are left, and twenty-seven of the New Testament here.
    expect(pace?.book).toEqual({ code: "MRK", date: "2027-01-11" });
    expect(pace?.testament).toEqual({ name: "New Testament", date: "2027-03-15" });
  });

  it("says no pace for a few chapters, nor a testament for the Apocrypha", () => {
    expect(findingsOf(books, daily("MRK", 7, "2026-12-24"), NOW).pace).toBeNull();
    const tobit = findingsOf(books, daily("TOB", 10, "2026-12-24"), NOW).pace;
    expect(tobit?.book?.code).toBe("TOB");
    expect(tobit?.testament).toBeNull();
    // A book that is finished says only its testament.
    const mark = findingsOf(books, daily("MRK", 16, "2026-12-24"), NOW).pace;
    expect(mark?.book).toBeNull();
    expect(mark?.testament?.name).toBe("New Testament");
  });
});

describe("a look back", () => {
  it("knows a month and a year by their first and last days", () => {
    expect(periodOf("month", "2026-12-24")).toEqual({
      kind: "month",
      id: "2026-12",
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(periodOf("month", "2028-02-10").to).toBe("2028-02-29");
    expect(periodOf("month", "2027-02-28").to).toBe("2027-02-28");
    expect(periodOf("year", "2026-03-05")).toMatchObject({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodName(periodOf("month", "2026-12-24"))).toBe("December 2026");
    expect(periodName(periodOf("year", "2026-12-24"))).toBe("2026");
  });

  it("offers the year around its end, and a month in the first days of the next", () => {
    expect(offeredPeriod("2026-12-19")).toBeNull();
    expect(offeredPeriod("2026-12-20")?.id).toBe("2026");
    expect(offeredPeriod("2026-12-31")?.id).toBe("2026");
    // In January it is the year that ended, and it comes before December does.
    expect(offeredPeriod("2027-01-01")?.id).toBe("2026");
    expect(offeredPeriod("2027-01-10")?.id).toBe("2026");
    expect(offeredPeriod("2027-01-11")).toBeNull();
    expect(offeredPeriod("2027-03-01")?.id).toBe("2027-02");
    expect(offeredPeriod("2027-03-03")?.id).toBe("2027-02");
    expect(offeredPeriod("2027-03-04")).toBeNull();
  });

  it("counts what a month came to, from what was read in it alone", () => {
    const read = [
      // November is not December's.
      ...range(1, 10).map((number) => chapter("MRK", number, "2026-11-30")),
      // Six days in a row, one of them of rest; Mark is finished on the 3rd.
      ...range(11, 16).map((number) => chapter("MRK", number, "2026-12-03")),
      chapter("JHN", 1, "2026-12-04"),
      chapter("JHN", 2, "2026-12-05"),
      chapter("JHN", 3, "2026-12-07"),
      chapter("JHN", 4, "2026-12-08"),
      // A day by itself, later.
      chapter("JHN", 5, "2026-12-20"),
      chapter("JHN", 6, "2026-12-20"),
      chapter("JHN", 7, "2026-12-20"),
    ];
    const back = lookBackOf(books, read, periodOf("month", "2026-12-24"), "2026-12-24");
    expect(back).toMatchObject({ chapters: 13, read: 6, books: 1, row: 6, rest: 1 });
    expect(back.most).toEqual({ code: "JHN", chapters: 7 });
    // The month is not over: its days end today.
    expect(back.days).toHaveLength(24);
    expect(back.days[2]).toEqual({ date: "2026-12-03", count: 6 });
    expect(worthOffering(back)).toBe(true);

    // Once it is over it has all its days, whenever it is looked back at.
    expect(
      lookBackOf(books, read, periodOf("month", "2026-12-24"), "2027-01-02").days,
    ).toHaveLength(31);
  });

  it("names no book where two lead together, and offers nothing made of too little", () => {
    const read = [
      chapter("MRK", 1, "2026-12-01"),
      chapter("JHN", 1, "2026-12-02"),
      chapter("JHN", 2, "2026-12-03"),
      chapter("MRK", 2, "2026-12-04"),
    ];
    const month = lookBackOf(books, read, periodOf("month", "2026-12-24"), "2026-12-24");
    expect(month).toMatchObject({ chapters: 4, read: 4, books: 0, row: 4, most: null });
    expect(worthOffering(month)).toBe(false);

    // Twelve days of reading make a year worth offering; eleven do not.
    const year = (days: number) =>
      lookBackOf(books, daily("GEN", days, "2026-06-30"), periodOf("year", NOW_DATE), NOW_DATE);
    expect(worthOffering(year(11))).toBe(false);
    expect(worthOffering(year(12))).toBe(true);
    expect(year(12).days).toHaveLength(358);
  });
});
