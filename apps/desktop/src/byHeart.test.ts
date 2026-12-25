import { describe, expect, it } from "vitest";
import {
  DAILY,
  dueInWords,
  dueToday,
  gapped,
  helpFor,
  isLearning,
  minutesToGoOver,
  moreHelp,
  timesGoneOver,
} from "./byHeart";
import { streakOf } from "./streak";
import type { ByHeart } from "./types";

/** Noon on a day of December 2026. */
const at = (day: number) => new Date(2026, 11, day, 12).getTime();

const verse = (
  number: number,
  due: string | null,
  goneOver: number[] = [],
  added = number,
): ByHeart => ({
  passage: { book: "PSA", chapter: 23, verse: number, end_chapter: 23, end_verse: number },
  added,
  step: 0,
  due,
  gone_over: goneOver,
  updated: added,
});

describe("verses by heart", () => {
  it("are due on their day and after it, the longest waiting first", () => {
    const deck = [
      verse(1, "2026-12-25"),
      verse(2, "2026-12-20"),
      verse(3, "2026-12-26"),
      verse(4, null),
    ];
    expect(dueToday(deck, "2026-12-25").map((due) => due.passage.verse)).toEqual([2, 1]);
  });

  it("come a few a day, however many are waiting", () => {
    const deck = Array.from({ length: 9 }, (_, index) => verse(index + 1, "2026-12-20"));
    expect(dueToday(deck, "2026-12-25")).toHaveLength(DAILY);
    // Two gone over today, and due again later: three are left of the day's share.
    const gone = [
      verse(10, "2026-12-26", [at(25)]),
      verse(11, "2026-12-27", [at(20), at(25)]),
      ...deck,
    ];
    expect(dueToday(gone, "2026-12-25")).toHaveLength(DAILY - 2);
  });

  it("say how long they take, never no time at all", () => {
    expect(minutesToGoOver(1)).toBe(1);
    expect(minutesToGoOver(3)).toBe(2);
    expect(minutesToGoOver(5)).toBe(3);
  });

  it("are known by their passage, not once taken out", () => {
    const deck = [verse(1, "2026-12-25"), verse(2, null)];
    expect(isLearning(deck, deck[0]?.passage ?? verse(9, null).passage)).toBe(true);
    expect(isLearning(deck, verse(2, "2026-12-25").passage)).toBe(false);
  });

  it("start with less help the further along they are", () => {
    expect([0, 1, 2, 3, 4, 5, 7].map(helpFor)).toEqual([
      "words",
      "letters",
      "letters",
      "gaps",
      "gaps",
      "none",
      "none",
    ]);
    expect(moreHelp("none")).toBe("gaps");
    expect(moreHelp("gaps")).toBe("letters");
    expect(moreHelp("letters")).toBe("words");
    expect(moreHelp("words")).toBe("words");
  });

  it("hide every other word in the gaps, never a mark alone", () => {
    expect(gapped("The LORD is my shepherd; I shall not want.")).toEqual([
      { word: "The", hidden: false },
      { word: "LORD", hidden: true },
      { word: "is", hidden: false },
      { word: "my", hidden: true },
      { word: "shepherd;", hidden: false },
      { word: "I", hidden: true },
      { word: "shall", hidden: false },
      { word: "not", hidden: true },
      { word: "want.", hidden: false },
    ]);
    expect(gapped("Jesus — wept").map((word) => word.hidden)).toEqual([false, false, false]);
  });

  it("say when they are due again in words", () => {
    expect(dueInWords("2026-12-25", "2026-12-25")).toBe("today");
    expect(dueInWords("2026-12-26", "2026-12-25")).toBe("tomorrow");
    expect(dueInWords("2026-12-31", "2026-12-25")).toBe("in 6 days");
    expect(dueInWords("2027-02-23", "2026-12-25")).toBe("23 February");
  });

  it("keep the day as a chapter read does", () => {
    const deck = [verse(1, "2026-12-26", [at(24), at(25)])];
    const streak = streakOf(timesGoneOver(deck), at(25));
    expect(streak).toMatchObject({ days: 2, today: true });
  });
});
