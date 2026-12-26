import { describe, expect, it } from "vitest";
import {
  type Ahead,
  booksRead,
  finishedOf,
  howFar,
  howNear,
  type MilestoneId,
  milestoneAbout,
  milestoneName,
  milestoneSaid,
  milestonesOf,
} from "./milestones";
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
const now = at("2026-12-24");
/** One ahead, as far off as said. */
const ahead = (id: MilestoneId, left: number, book: string | null = null): Ahead => ({
  id,
  left,
  share: 0,
  book,
});
/** A book of so many chapters. */
const book = (code: string, chapters: number, group: Book["group"] = "old_testament"): Book => ({
  code,
  name: code,
  group,
  chapters: Array.from({ length: chapters }, (_, index) => index + 1),
});
/** So many days one after another, a chapter of a book the translation lacks on each. */
const daily = (days: number, from = "2026-01-01"): ReadChapter[] =>
  Array.from({ length: days }, (_, index) => ({
    book: "XXX",
    chapter: index + 1,
    read: at(from) + index * 86_400_000,
  }));

describe("milestonesOf", () => {
  it("has nothing reached before a chapter is read, and the first chapter ahead", () => {
    const { reached, next } = milestonesOf(books, [], now);
    expect(reached).toEqual([]);
    expect(next).toEqual({ id: "first-chapter", left: 1, share: 0, book: null });
  });

  it("dates the first chapter by the earliest read", () => {
    const { reached } = milestonesOf(
      books,
      [read("GEN", 2, "2026-12-20"), read("GEN", 1, "2026-12-18")],
      now,
    );
    expect(reached).toEqual([{ id: "first-chapter", at: at("2026-12-18"), book: null }]);
  });

  it("dates a book by its last chapter, and the first book by the first one finished", () => {
    const { reached } = milestonesOf(
      books,
      [
        read("JHN", 1, "2026-12-01"),
        read("JHN", 2, "2026-12-02"),
        read("OBA", 1, "2026-12-09"),
        read("MRK", 1, "2026-12-03"),
        read("MRK", 2, "2026-12-04"),
      ],
      now,
    );
    expect(reached).toEqual([
      { id: "first-chapter", at: at("2026-12-01"), book: null },
      { id: "first-book", at: at("2026-12-04"), book: "MRK" },
      { id: "gospel", at: at("2026-12-04"), book: "MRK" },
    ]);
  });

  it("counts a book outside the two testaments as a book, and as nothing more", () => {
    const { reached } = milestonesOf(books, [read("TOB", 1, "2026-12-01")], now);
    expect(ids(reached)).toEqual(["first-chapter", "first-book"]);
  });

  it("counts days on which a chapter was read, in a row or not", () => {
    const days = ["01-03", "01-04", "02-11", "03-01", "03-02", "06-30"];
    const six = days.map((day, index) => read("PSA", index + 1, `2026-${day}`));
    expect(ids(milestonesOf(books, six, now).reached)).toEqual([]);
    expect(milestonesOf(books, six, now).next).toMatchObject({ id: "first-chapter", left: 1 });

    const seven = [...six, read("GEN", 1, "2026-12-24"), read("GEN", 2, "2026-12-24")];
    const { reached } = milestonesOf(books, seven, now);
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
    const { reached, next } = milestonesOf([psalms], hundred, now);
    expect(reached.at(-1)).toEqual({ id: "chapters-100", at: hundred[99]?.read, book: null });
    expect(ids(reached)).toEqual(["first-chapter", "chapters-50", "chapters-100"]);
    expect(milestonesOf([psalms], hundred.slice(0, 99), now).next).toEqual({
      id: "chapters-100",
      left: 1,
      share: 0.99,
      book: null,
    });
    // A book of psalms alone has no Gospel, New Testament or whole Bible to offer.
    expect(next).toMatchObject({ id: "days-7", left: 6 });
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
    const { reached, next } = milestonesOf(books, all, now);
    expect(reached).toContainEqual({ id: "new-testament", at: at("2026-01-05"), book: null });
    // Without the Apocrypha, which Tobit stands for here.
    expect(reached).toContainEqual({ id: "bible", at: at("2026-02-04"), book: null });
    // Nine days, but never seven of them in a row.
    expect(next).toEqual({ id: "row-7", left: 7, share: 0, book: null });
  });

  it("does not call a New Testament alone the whole Bible", () => {
    const later = books.filter((book) => book.group === "new_testament");
    const all = later.flatMap((book) =>
      book.chapters.map((chapter) => read(book.code, chapter, "2026-01-01")),
    );
    expect(ids(milestonesOf(later, all, now).reached)).toEqual([
      "first-chapter",
      "first-book",
      "gospel",
      "new-testament",
    ]);
  });

  it("puts the nearest one ahead, and says how far it is", () => {
    const some = [read("JHN", 1, "2026-12-01"), read("JHN", 2, "2026-12-02")];
    const { next } = milestonesOf(books, some, now);
    expect(next).toEqual({ id: "first-book", left: 1, share: 2 / 3, book: "JHN" });
    expect(next === null ? "" : howFar(next, books)).toBe("1 more chapter of John");
    expect(howFar(ahead("days-7", 3), books)).toBe("3 more days of reading");
    expect(howFar(ahead("bible", 1189), books)).toBe("1,189 more chapters");
    expect(howFar(ahead("books-10", 1), books)).toBe("1 more book");
    expect(howFar(ahead("first-chapter", 1), books)).toBe("Mark a chapter as read at its foot");
  });

  it("reaches days in a row with a day of rest among them, and keeps them once the row ends", () => {
    // The fourth is rested on.
    const days = ["01", "02", "03", "05", "06", "07"];
    const week = days.map((day, index) => read("PSA", index + 1, `2026-12-${day}`));
    const then = milestonesOf(books, week, at("2026-12-07"));
    expect(then.reached).toEqual([{ id: "row-7", at: at("2026-12-07"), book: null }]);
    // A reader who has the days in a row left out is shown none of them, reached or ahead.
    const without = milestonesOf(books, week, at("2026-12-07"), false);
    expect(without.reached).toEqual([]);
    expect(without.next?.id.startsWith("row-")).toBe(false);

    const one = milestonesOf(books, week.slice(0, 5), at("2026-12-06"));
    expect(one.reached).toEqual([]);
    expect(howFar(ahead("row-7", 7 - 6), books)).toBe("1 more day in a row");

    // Months later the row is long over: it is still reached, and the next one starts again.
    const later = [...week, read("GEN", 1, "2027-03-01")];
    const { reached, next } = milestonesOf(books, later, at("2027-03-01"));
    expect(ids(reached)).toEqual(["row-7", "first-chapter", "days-7"]);
    expect(next).toEqual({ id: "first-book", left: 2, share: 1 / 3, book: "GEN" });
    expect(howFar(ahead("row-30", 29), books)).toBe("29 more days in a row");
  });

  it("counts a day kept by verses gone over by heart, as home does", () => {
    const days = ["01", "02", "03", "05", "06"];
    const five = days.map((day, index) => read("PSA", index + 1, `2026-12-${day}`));
    const goneOver = [{ gone_over: [at("2026-12-07")], due: null }];
    const { reached } = milestonesOf(books, five, at("2026-12-07"), true, goneOver);
    expect(reached).toEqual([{ id: "row-7", at: at("2026-12-07"), book: null }]);
    // A chapter read on a day already kept by heart is not the first of the day.
    const card = finishedOf(books, five, { book: "GEN", chapter: 1 }, at("2026-12-07"), goneOver);
    expect(card?.streak).toBeNull();
  });
});

describe("the ladder", () => {
  const all: MilestoneId[] = [
    "first-chapter",
    "first-book",
    "gospel",
    "days-7",
    "row-7",
    "row-30",
    "days-40",
    "chapters-50",
    "by-heart",
    "chapters-100",
    "days-100",
    "row-100",
    "books-10",
    "psalms",
    "law",
    "new-testament",
    "chapters-500",
    "days-365",
    "row-365",
    "bible",
  ];
  // A Bible in small: the Law, six more books, the Psalms and two Gospels.
  const small: Book[] = [
    ...["GEN", "EXO", "LEV", "NUM", "DEU"].map((code) => book(code, 2)),
    ...["JOS", "JDG", "RUT", "1SA", "2SA", "1KI"].map((code) => book(code, 1)),
    book("PSA", 3),
    book("MRK", 2, "new_testament"),
    book("JHN", 2, "new_testament"),
  ];
  const whole = (those: readonly Book[], date: string) =>
    those.flatMap(({ code, chapters }) => chapters.map((chapter) => read(code, chapter, date)));

  it("has twenty, each with a name, what it is for and a quiet line, and none of them shouts", () => {
    const { reached, ahead } = milestonesOf(small, [], now);
    expect(reached).toEqual([]);
    expect(ids(ahead).sort()).toEqual([...all].sort());
    for (const id of all) {
      const words = [milestoneName(id), milestoneAbout(id), milestoneSaid(id)];
      expect(words.every((line) => line.length > 0 && !line.includes("!"))).toBe(true);
    }
  });

  it("counts chapters to 50, 100 and 500, each dated by the chapter that made it", () => {
    const long = book("PSA", 600);
    const many = long.chapters.map((chapter) => ({
      book: "PSA",
      chapter,
      read: at("2026-01-01") + chapter * 60_000,
    }));
    for (const goal of [50, 100, 500]) {
      const id = `chapters-${goal}` as MilestoneId;
      const short = milestonesOf([long], many.slice(0, goal - 1), now);
      expect(ids(short.reached)).not.toContain(id);
      expect(short.ahead.find((one) => one.id === id)).toMatchObject({ left: 1 });
      expect(milestonesOf([long], many.slice(0, goal), now).reached).toContainEqual({
        id,
        at: many[goal - 1]?.read,
        book: null,
      });
    }
    // A chapter the translation lacks is not one of them.
    const others = many.slice(0, 50).map((entry) => ({ ...entry, book: "XXX" }));
    expect(ids(milestonesOf([long], others, now).reached)).toEqual([]);
  });

  it("counts days of reading to 7, 40, 100 and 365, in a row or not", () => {
    // Every other day: never two in a row.
    const apart = Array.from({ length: 365 }, (_, index) => ({
      book: "XXX",
      chapter: 1,
      read: at("2024-01-01") + index * 2 * 86_400_000,
    }));
    for (const goal of [7, 40, 100, 365]) {
      const id = `days-${goal}` as MilestoneId;
      expect(ids(milestonesOf(small, apart.slice(0, goal - 1), now).reached)).not.toContain(id);
      expect(milestonesOf(small, apart.slice(0, goal), now).reached).toContainEqual({
        id,
        at: apart[goal - 1]?.read,
        book: null,
      });
    }
    expect(ids(milestonesOf(small, apart, now).reached)).not.toContain("row-7");
  });

  it("counts days in a row to 7, 30, 100 and 365, on the day the row became that long", () => {
    for (const goal of [7, 30, 100, 365]) {
      const id = `row-${goal}` as MilestoneId;
      const row = daily(goal, "2025-01-01");
      const day = (n: number) => row[n - 1]?.read ?? 0;
      const short = milestonesOf(small, row.slice(0, goal - 1), day(goal - 1));
      expect(ids(short.reached)).not.toContain(id);
      expect(short.ahead.find((one) => one.id === id)).toMatchObject({
        left: 1,
        share: (goal - 1) / goal,
      });
      // Long after the row has ended it is still reached, on the same day.
      expect(milestonesOf(small, row, now).reached).toContainEqual({
        id,
        at: day(goal),
        book: null,
      });
    }
  });

  it("reaches 10 books finished with the tenth, whichever they are", () => {
    const [first, ...rest] = small;
    const nine = whole(small.slice(1, 10), "2026-03-01");
    const short = milestonesOf(small, nine, now);
    expect(ids(short.reached)).not.toContain("books-10");
    const tenth = short.ahead.find((one) => one.id === "books-10");
    expect(tenth).toEqual({ id: "books-10", left: 1, share: 0.9, book: null });
    expect(tenth === undefined ? "" : howFar(tenth, small)).toBe("1 more book");
    const ten = [...nine, ...whole(first === undefined ? [] : [first], "2026-03-09")];
    expect(milestonesOf(small, ten, now).reached).toContainEqual({
      id: "books-10",
      at: at("2026-03-09"),
      book: null,
    });
    // A translation of fewer than ten books is not offered it.
    expect(ids(milestonesOf(rest.slice(0, 8), [], now).ahead)).not.toContain("books-10");
  });

  it("reaches the Law and the Psalms with their last chapter", () => {
    const law = small.slice(0, 5);
    const most = whole(law, "2026-02-01").slice(0, -1);
    expect(milestonesOf(small, most, now).ahead.find((one) => one.id === "law")).toEqual({
      id: "law",
      left: 1,
      share: 0.9,
      book: null,
    });
    const done = [...most, read("DEU", 2, "2026-02-09"), ...whole([book("PSA", 3)], "2026-02-10")];
    const { reached } = milestonesOf(small, done, now);
    expect(reached).toContainEqual({ id: "law", at: at("2026-02-09"), book: null });
    expect(reached).toContainEqual({ id: "psalms", at: at("2026-02-10"), book: null });
    // A translation with only some of the Law's books, or without the Psalms, is not offered them.
    const lacking = milestonesOf(small.slice(1, 11), [], now);
    expect(ids(lacking.ahead)).not.toContain("law");
    expect(ids(lacking.ahead)).not.toContain("psalms");
  });

  it("reaches a verse by heart when one verse has been gone over five times", () => {
    const times = [1, 2, 4, 8, 15].map((day) => at(`2026-11-${String(day).padStart(2, "0")}`));
    const four = [
      { gone_over: times.slice(0, 4), due: "2026-11-15" },
      { gone_over: times.slice(0, 3), due: "2026-11-09" },
    ];
    const short = milestonesOf(books, [], now, true, four);
    // Seven goings over, but no verse five times.
    expect(ids(short.reached)).not.toContain("by-heart");
    expect(short.ahead.find((one) => one.id === "by-heart")).toEqual({
      id: "by-heart",
      left: 1,
      share: 0.8,
      book: null,
    });
    expect(howFar(ahead("by-heart", 1), books)).toBe("Go over a verse 1 more time");
    expect(howFar(ahead("by-heart", 5), books)).toBe("Go over a verse 5 times");
    // Taken out again, the verse has no day due, and its milestone stays.
    const five = [{ gone_over: times, due: null }];
    expect(milestonesOf(books, [], now, true, five).reached).toContainEqual({
      id: "by-heart",
      at: times[4],
      book: null,
    });
  });
});

describe("the nearest one ahead", () => {
  it("is the fewest chapters or days off, the lesser first where two are as near", () => {
    // Five days in a row, of a book the translation lacks: two days from seven either way.
    const five = daily(5, "2026-12-19");
    const before = milestonesOf(books, five, at("2026-12-23"));
    expect(ids(before.ahead).slice(0, 5)).toEqual([
      "first-chapter",
      "first-book",
      "gospel",
      "days-7",
      "row-7",
    ]);
    expect(before.next?.id).toBe("first-chapter");
    // Two chapters of Genesis the next day: a chapter from the book, a day from both sevens.
    const started = [...five, read("GEN", 1, "2026-12-24"), read("GEN", 2, "2026-12-24")];
    const { ahead, next } = milestonesOf(books, started, now);
    expect(next).toMatchObject({ id: "first-book", left: 1, book: "GEN" });
    expect(ids(ahead).slice(0, 4)).toEqual(["first-book", "days-7", "row-7", "gospel"]);
  });

  it("is never a verse by heart for a reader who has not taken one up", () => {
    const { ahead, next } = milestonesOf(books, [], now);
    expect(ahead.find((one) => one.id === "by-heart")).toMatchObject({ left: 5, share: 0 });
    expect(next?.id).toBe("first-chapter");
    const mark = [read("MRK", 1, "2026-12-01"), read("MRK", 2, "2026-12-02")];
    const learning = [{ gone_over: [at("2026-12-01"), at("2026-12-02")], due: "2026-12-24" }];
    // Genesis not begun, three more times is nearer than anything to read.
    expect(milestonesOf(books, mark, now, true, learning).next).toMatchObject({
      id: "by-heart",
      left: 3,
    });
    expect(milestonesOf(books, mark, now, true, []).next?.id).not.toBe("by-heart");
  });

  it("takes ten books to be as far as the books begun and books of the usual length", () => {
    const library = Array.from({ length: 12 }, (_, index) =>
      book(`B${index}`, index === 0 ? 1 : 30),
    );
    // One short book read and one long one begun: eight more of thirty chapters, and 29.
    const some = [read("B0", 1, "2026-12-01"), read("B1", 1, "2026-12-02")];
    const { ahead } = milestonesOf(library, some, now);
    // Not the nearest: 50 chapters is 48 off, the tenth book 269.
    expect(ids(ahead).indexOf("books-10")).toBeGreaterThan(ids(ahead).indexOf("chapters-100"));
    expect(ahead.find((one) => one.id === "books-10")).toMatchObject({ left: 9, share: 0.1 });
  });

  it("says how near in one line", () => {
    expect(howNear(ahead("chapters-50", 3), books)).toBe("3 more chapters to 50");
    expect(howNear(ahead("days-40", 1), books)).toBe("1 more day of reading to 40");
    expect(howNear(ahead("row-30", 2), books)).toBe("2 more days in a row to 30");
    expect(howNear(ahead("books-10", 1), books)).toBe("1 more book to 10");
    expect(howNear(ahead("gospel", 1, "MRK"), books)).toBe(
      "1 more chapter of Mark to finish a Gospel",
    );
    expect(howNear(ahead("first-book", 2, "GEN"), books)).toBe(
      "2 more chapters of Genesis to finish the first book",
    );
    expect(howNear(ahead("law", 4), books)).toBe("4 more chapters to finish the Law");
    expect(howNear(ahead("bible", 12), books)).toBe("12 more chapters to finish the whole Bible");
  });
});

describe("the days in a row left out", () => {
  it("leaves every milestone that is a row out, reached, ahead and next", () => {
    const row = daily(31, "2026-11-24");
    const shown = milestonesOf(books, row, now);
    expect(ids(shown.reached)).toEqual(expect.arrayContaining(["row-7", "row-30"]));
    expect(ids(shown.ahead)).toEqual(expect.arrayContaining(["row-100", "row-365"]));

    const hidden = milestonesOf(books, row, now, false);
    const rows = (list: readonly { id: string }[]) =>
      ids(list).filter((id) => id.startsWith("row-"));
    expect(rows(hidden.reached)).toEqual([]);
    expect(rows(hidden.ahead)).toEqual([]);
    expect(hidden.next?.id.startsWith("row-")).toBe(false);
    // The days of reading are not a row, and stay.
    expect(ids(hidden.reached)).toContain("days-7");
  });

  it("says nothing of a row on the card either", () => {
    const six = daily(6, "2026-12-18");
    const place = { book: "GEN", chapter: 1 };
    expect(ids(finishedOf(books, six, place, now)?.milestones ?? [])).toEqual([
      "row-7",
      "days-7",
      "first-chapter",
    ]);
    const hidden = finishedOf(books, six, place, now, [], false);
    expect(ids(hidden?.milestones ?? [])).toEqual(["days-7", "first-chapter"]);
    expect(hidden?.next?.id.startsWith("row-")).toBe(false);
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
  it("says how far the book has come, the chapter counted whether or not it is recorded", () => {
    const before = [read("GEN", 1, "2026-12-20")];
    const place = { book: "GEN", chapter: 2 };
    const came = { read: 2, total: 3, milestones: [], streak: { from: 0, days: 1 } };
    expect(finishedOf(books, before, place, now)).toMatchObject(came);
    expect(finishedOf(books, [...before, read("GEN", 2, "2026-12-24")], place, now)).toMatchObject(
      came,
    );
  });

  it("names the milestones the chapter reached, the greatest first", () => {
    expect(finishedOf(books, [], { book: "GEN", chapter: 1 }, now)?.milestones).toEqual([
      { id: "first-chapter", at: now, book: null },
    ]);
    // The first book finished is a Gospel: the Gospel leads.
    const mark = finishedOf(
      books,
      [read("MRK", 1, "2026-12-20")],
      { book: "MRK", chapter: 2 },
      now,
    );
    expect(mark?.milestones).toEqual([
      { id: "gospel", at: now, book: "MRK" },
      { id: "first-book", at: now, book: "MRK" },
    ]);
  });

  it("names the nearest one ahead, and says it is near when the chapter brought it within five", () => {
    // One chapter of Genesis left: the first book is next, and near.
    const one = finishedOf(books, [read("GEN", 1, "2026-12-23")], { book: "GEN", chapter: 2 }, now);
    expect(one).toMatchObject({ next: { id: "first-book", left: 1, book: "GEN" }, near: true });
    // Five days of reading behind: this chapter makes the sixth, a day from seven.
    const long = [book("ISA", 66), book("JER", 52)];
    const days = [1, 2, 3, 4, 5].map((day) => read("JER", day, `2026-01-0${day}`));
    const far = finishedOf(long, days, { book: "ISA", chapter: 1 }, now);
    expect(far).toMatchObject({ milestones: [], next: { id: "days-7", left: 1 }, near: true });
    // Six days from seven is not near.
    const further = finishedOf(long, [], { book: "ISA", chapter: 1 }, now);
    expect(further).toMatchObject({ next: { id: "days-7", left: 6 }, near: false });
    // A second chapter the same day brings no day nearer: it is not said again.
    const again = finishedOf(
      long,
      [read("ISA", 1, "2026-12-24")],
      { book: "ISA", chapter: 2 },
      now,
    );
    expect(again).toMatchObject({ next: { id: "days-7", left: 6 }, near: false });
    const same = [...daily(5, "2026-12-19"), read("ISA", 1, "2026-12-24")];
    expect(finishedOf(long, same, { book: "ISA", chapter: 2 }, now)).toMatchObject({
      next: { id: "days-7", left: 1 },
      near: false,
    });
    // Never a verse by heart, which no chapter brings nearer.
    const learning = [{ gone_over: [1, 2, 3, 4], due: "2026-12-24" }];
    expect(finishedOf(long, [], { book: "ISA", chapter: 1 }, now, learning)?.next?.id).toBe(
      "days-7",
    );
  });

  it("says a milestone once: not for the next chapter, nor for a second Gospel", () => {
    const mark = [read("MRK", 1, "2026-12-20"), read("MRK", 2, "2026-12-21")];
    expect(finishedOf(books, mark, { book: "GEN", chapter: 1 }, now)?.milestones).toEqual([]);
    const john = [...mark, read("JHN", 1, "2026-12-22"), read("JHN", 2, "2026-12-23")];
    expect(finishedOf(books, john, { book: "JHN", chapter: 3 }, now)).toEqual({
      read: 3,
      total: 3,
      milestones: [{ id: "new-testament", at: now, book: null }],
      next: { id: "days-7", left: 2, share: 5 / 7, book: null },
      near: true,
      streak: { from: 4, days: 5, rest: 0 },
    });
  });

  it("gives the days in a row for the first chapter of the day only, and says a row reached", () => {
    const today = [read("GEN", 1, "2026-12-24")];
    expect(finishedOf(books, today, { book: "GEN", chapter: 2 }, now)?.streak).toBeNull();

    const chapters = ["GEN 1", "GEN 2", "GEN 3", "OBA 1", "MRK 1", "MRK 2"];
    const six = chapters.map((name, index) =>
      read(name.slice(0, 3), Number(name.slice(4)), `2026-12-${18 + index}`),
    );
    // The seventh day of reading is also the seventh in a row: the row leads.
    expect(finishedOf(books, six, { book: "JHN", chapter: 1 }, now)).toMatchObject({
      read: 1,
      total: 3,
      milestones: [
        { id: "row-7", at: now, book: null },
        { id: "days-7", at: now, book: null },
      ],
      streak: { from: 6, days: 7 },
    });
  });

  it("has nothing to say of a book the translation lacks", () => {
    expect(finishedOf(books, [], { book: "SIR", chapter: 1 }, now)).toBeNull();
  });
});
