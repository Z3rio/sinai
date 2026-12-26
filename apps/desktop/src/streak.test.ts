import { describe, expect, it } from "vitest";
import { restOf, rowReached, streakOf } from "./streak";

/** Noon on a day of December 2026, and a chapter read then. */
const at = (day: number) => new Date(2026, 11, day, 12).getTime();
const read = (...days: number[]) =>
  days.map((day, index) => ({ book: "GEN", chapter: index + 1, read: at(day) }));
const LETTER = { read: "R", rest: "z", open: "o", missed: "-" };
const states = (days: number[], today: number) =>
  streakOf(read(...days), at(today))
    .week.map((day) => LETTER[day.state])
    .join("");

describe("the streak", () => {
  it("is nothing before anything is read", () => {
    const streak = streakOf([], at(20));
    expect(streak).toMatchObject({ days: 0, longest: 0, today: false });
    expect(streak.week.map((day) => day.date)).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(states([], 20)).toBe("------o");
  });

  it("counts days in a row, each day once", () => {
    expect(streakOf(read(18, 19, 19, 20, 20), at(20))).toMatchObject({
      days: 3,
      longest: 3,
      today: true,
    });
  });

  it("stands while today is still open", () => {
    expect(streakOf(read(18, 19), at(20))).toMatchObject({ days: 2, today: false });
    expect(states([18, 19], 20)).toBe("----RRo");
  });

  it("takes one missed day as a day of rest", () => {
    expect(streakOf(read(15, 16, 18, 19), at(19))).toMatchObject({
      days: 5,
      rest: 1,
      longest: 5,
      longestRest: 1,
    });
    expect(states([15, 16, 18, 19], 19)).toBe("--RRzRR");
  });

  it("ends after two missed days", () => {
    expect(streakOf(read(14, 15, 16, 19), at(19))).toMatchObject({ days: 1, longest: 3 });
    expect(streakOf(read(14, 15, 16), at(19))).toMatchObject({ days: 0, longest: 3 });
  });

  it("names the days of rest of the row it counts, and of the longest", () => {
    // A row of five with a day of rest that has ended, then two days standing.
    expect(streakOf(read(1, 2, 4, 5, 18, 19), at(19))).toMatchObject({
      days: 2,
      rest: 0,
      longest: 5,
      longestRest: 1,
    });
    expect(restOf(0)).toBe("");
    expect(restOf(2)).toBe(", 2 of rest");
  });

  it("gives one day of rest in seven, not two", () => {
    // Rest on the 12th; the 14th comes too soon after it.
    expect(streakOf(read(10, 11, 13, 15), at(15))).toMatchObject({ days: 1, longest: 4 });
    // Rest on the 11th and again on the 18th.
    expect(streakOf(read(10, 12, 13, 14, 15, 16, 17, 19), at(19))).toMatchObject({ days: 10 });
  });

  it("stands over a day of rest taken yesterday, until today is over", () => {
    const streak = streakOf(read(16, 17, 18), at(20));
    expect(streak).toMatchObject({ days: 3, today: false });
    expect(streak.week.slice(-2).map((day) => day.state)).toEqual(["rest", "open"]);
    expect(streakOf(read(16, 17, 18), at(21)).days).toBe(0);
  });

  it("goes over the end of a month", () => {
    const days = [at(30), at(31), new Date(2027, 0, 1, 12).getTime()];
    const chapters = days.map((time, index) => ({ book: "GEN", chapter: index + 1, read: time }));
    expect(streakOf(chapters, new Date(2027, 0, 1, 18).getTime()).days).toBe(3);
  });

  it("says when a row first became so long", () => {
    expect(rowReached(read(10, 11, 12, 13, 14, 15, 16), 7)).toBe("2026-12-16");
    // The seventh day is the day of rest: it counts once the day after it is read.
    expect(rowReached(read(10, 11, 12, 13, 14, 15, 17), 7)).toBe("2026-12-17");
    expect(rowReached(read(10, 11, 12), 7)).toBeNull();
    expect(rowReached(read(10, 11, 14, 15, 16), 3)).toBe("2026-12-16");
  });
});
