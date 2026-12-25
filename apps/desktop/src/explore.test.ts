import { describe, expect, it } from "vitest";
import {
  dayNumber,
  KNOWN_PLACES,
  personFor,
  placeFor,
  sittingOf,
  themeFor,
  wordFor,
} from "./explore";
import type { Named } from "./people";
import type { MapPlace, ModuleInfo, ThemeNames } from "./types";

const index = (names: string[], known: string[] = []): ThemeNames => ({
  info: { id: "nave" } as ModuleInfo,
  names,
  groups:
    known.length === 0
      ? []
      : [{ heading: "Life", topics: known.map((name) => ({ name, topic: `${name}, of God` })) }],
});

const place = (id: string): MapPlace => ({
  id,
  name: id,
  longitude: 35,
  latitude: 31,
  verses: 1,
  near: false,
});

describe("the day's picks", () => {
  it("counts the days, one a day", () => {
    expect(dayNumber("2000-01-01")).toBe(0);
    expect(dayNumber("2026-12-25") - dayNumber("2026-12-24")).toBe(1);
    // Across the night the clocks change.
    expect(dayNumber("2026-03-30") - dayNumber("2026-03-28")).toBe(2);
  });

  it("takes the themes in turn, the well-known ones where there are any", () => {
    const all = index(["Aaron", "Abana", "Hope"], ["Hope", "Grief"]);
    const days = ["2026-12-24", "2026-12-25", "2026-12-26"].map((day) => themeFor(all, day));
    expect(days.map((theme) => theme?.name).sort()).toEqual(["Grief", "Hope", "Hope"].sort());
    expect(days[0]).not.toEqual(days[1]);
    expect(days[0]).toEqual(days[2]);
    expect(days[0]?.topic).toBe(`${days[0]?.name}, of God`);
    // With none singled out, any theme, under its own name.
    const plain = themeFor(index(["Aaron", "Abana"]), "2026-12-24");
    expect(plain?.topic).toBe(plain?.name);
    expect(themeFor(index([]), "2026-12-24")).toBeNull();
  });

  it("takes the most named places in turn, and no others", () => {
    const places = Array.from({ length: KNOWN_PLACES + 80 }, (_, at) => place(`place ${at}`));
    const seen = new Set(
      Array.from(
        { length: 400 },
        (_, day) =>
          placeFor(
            places,
            `2026-${String(1 + (day % 12)).padStart(2, "0")}-${String(1 + (day % 28)).padStart(2, "0")}`,
          )?.id,
      ),
    );
    expect([...seen].every((id) => Number(id?.slice(6)) < KNOWN_PLACES)).toBe(true);
    expect(placeFor(places, "2026-12-24")).not.toEqual(placeFor(places, "2026-12-25"));
    expect(placeFor([], "2026-12-24")).toBeNull();
  });

  it("takes a person of a chapter, never a place", () => {
    const named: Named[] = [
      { id: "bethlehem", name: "Bethlehem", kind: "place", verses: [4] },
      { id: "mary", name: "Mary", kind: "person", verses: [5] },
    ];
    expect(personFor(named, "2026-12-24")?.id).toBe("mary");
    expect(personFor(named, "2026-12-25")?.id).toBe("mary");
    expect(personFor(named.slice(0, 1), "2026-12-24")).toBeNull();
  });

  it("looks at the longest word that stands for one of the original", () => {
    const words = [
      { english: "For", strong: "G1063" },
      { english: "unto you", strong: "G5213" },
      { english: "is born", strong: "G5088" },
      { english: "this day", strong: "G4594" },
      { english: "altogether", added: true, strong: "G1" },
      { english: "in the city of David;" },
      { english: "a Saviour,", strong: "G4990" },
    ];
    expect(wordFor(words)?.strong).toBe("G4990");
    // The first of equals, and never a word the translators added.
    expect(wordFor(words.slice(0, 5))?.strong).toBe("G5213");
    expect(wordFor([{ english: "In the beginning" }])).toBeNull();
  });

  it("sits down with four short passages of a theme, and others the day after", () => {
    const verse = (number: number, length = 1) => ({
      book: "PSA",
      chapter: 1,
      verse: number,
      end_chapter: 1,
      end_verse: number + length - 1,
    });
    const best = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => verse(number));
    const firsts = (date: string, of = best) => sittingOf(of, date).map((to) => to.verse);
    // 2000-01-01 is day 0.
    expect(firsts("2000-01-01")).toEqual([1, 2, 3, 4]);
    expect(firsts("2000-01-02")).toEqual([5, 6, 7, 8]);
    expect(firsts("2000-01-03")).toEqual([1, 2, 3, 4]);
    // With fewer than eight, the same every day.
    expect(firsts("2000-01-02", best.slice(0, 6))).toEqual([1, 2, 3, 4]);
    // A long passage, and one that runs into the next chapter, are left to the themes.
    const long = [verse(1, 13), { ...verse(2), end_chapter: 2 }, verse(3, 12), verse(4)];
    expect(firsts("2000-01-01", long)).toEqual([3, 4]);
  });
});
