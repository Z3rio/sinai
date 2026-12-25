import { describe, expect, it } from "vitest";
import { addDays } from "./plans";
import { adventSunday, easter, SEASON_READINGS, seasonOn } from "./seasons";

/** How many chapters each book the lists read from has, in the King James Version. */
const CHAPTERS: Record<string, number> = {
  NUM: 36,
  DEU: 34,
  JOB: 42,
  PSA: 150,
  ISA: 66,
  JER: 52,
  LAM: 5,
  EZK: 48,
  DAN: 12,
  HOS: 14,
  JOL: 3,
  JON: 4,
  MIC: 7,
  ZEC: 14,
  MAL: 4,
  MAT: 28,
  MRK: 16,
  LUK: 24,
  JHN: 21,
  ACT: 28,
  ROM: 16,
  "1CO": 16,
  "2CO": 13,
  GAL: 6,
  EPH: 6,
  PHP: 4,
  COL: 4,
  "1TH": 5,
  TIT: 3,
  HEB: 13,
  "1PE": 5,
  "1JN": 5,
  REV: 22,
};

const on = (date: string) => {
  const season = seasonOn(date);
  return season === null
    ? null
    : `${season.name} ${season.day}: ${season.reading.book} ${season.reading.chapter}, ${season.said}`;
};

describe("easter", () => {
  it("is the day the Western churches keep", () => {
    expect(easter(2024)).toBe("2024-03-31");
    expect(easter(2025)).toBe("2025-04-20");
    expect(easter(2026)).toBe("2026-04-05");
    expect(easter(2027)).toBe("2027-03-28");
    expect(easter(2028)).toBe("2028-04-16");
  });

  it("can be as early as the 22nd of March and as late as the 25th of April", () => {
    expect(easter(1818)).toBe("1818-03-22");
    expect(easter(2008)).toBe("2008-03-23");
    expect(easter(2011)).toBe("2011-04-24");
    expect(easter(2038)).toBe("2038-04-25");
  });
});

describe("adventSunday", () => {
  it("is the fourth Sunday before Christmas Day", () => {
    // Christmas on a Sunday makes the longest Advent, on a Monday the shortest.
    expect(adventSunday(2022)).toBe("2022-11-27");
    expect(adventSunday(2023)).toBe("2023-12-03");
    expect(adventSunday(2026)).toBe("2026-11-29");
  });
});

describe("seasonOn", () => {
  it("names the twelve days of Christmas, over the new year", () => {
    expect(on("2026-12-25")).toBe("Christmas 1: LUK 2, Christmas Day");
    expect(on("2026-12-26")).toBe("Christmas 2: JHN 1, The second day of Christmas");
    expect(on("2027-01-01")).toBe("Christmas 8: PHP 2, The eighth day of Christmas");
    expect(on("2027-01-05")).toBe("Christmas 12: ISA 60, The twelfth day of Christmas");
    expect(on("2027-01-06")).toBeNull();
  });

  it("ends every Advent on the same chapters, long or short", () => {
    expect(on("2022-11-26")).toBeNull();
    expect(on("2022-11-27")).toBe("Advent 1: ISA 2, Advent Sunday");
    expect(on("2023-12-02")).toBeNull();
    expect(on("2023-12-03")).toBe("Advent 1: ISA 52, Advent Sunday");
    expect(on("2023-12-04")).toBe("Advent 2: ISA 61, 21 days to Christmas");
    for (const year of [2022, 2023, 2026]) {
      expect(seasonOn(`${year}-12-23`)?.reading).toEqual({ book: "LUK", chapter: 1 });
      expect(seasonOn(`${year}-12-24`)?.said).toBe("Christmas Eve");
      expect(seasonOn(`${year}-12-24`)?.reading).toEqual({ book: "MAT", chapter: 1 });
    }
  });

  it("goes from Ash Wednesday through Holy Week to Pentecost", () => {
    expect(on("2026-02-17")).toBeNull();
    expect(on("2026-02-18")).toBe("Lent 1: JOL 2, Ash Wednesday");
    expect(on("2026-02-19")).toBe("Lent 2: PSA 51, 45 days to Easter");
    expect(on("2026-03-28")).toBe("Lent 39: JHN 12, 8 days to Easter");
    expect(on("2026-03-29")).toBe("Holy Week 1: MRK 11, Palm Sunday");
    expect(on("2026-04-02")).toBe("Holy Week 5: JHN 13, Maundy Thursday");
    expect(on("2026-04-03")).toBe("Holy Week 6: MRK 15, Good Friday");
    expect(on("2026-04-04")).toBe("Holy Week 7: PSA 16, Holy Saturday");
    expect(on("2026-04-05")).toBe("Easter 1: JHN 20, Easter Day");
    expect(on("2026-04-06")).toBe("Easter 2: MAT 28, 48 days to Pentecost");
    expect(on("2026-05-14")).toBe("Easter 40: ACT 1, Ascension Day");
    expect(on("2026-05-23")).toBe("Easter 49: 1CO 12, 1 day to Pentecost");
    expect(on("2026-05-24")).toBe("Easter 50: ACT 2, Pentecost");
    expect(on("2026-05-25")).toBeNull();
    expect(on("2026-07-01")).toBeNull();
  });

  it("keeps its days in a leap year, and in an early and a late one", () => {
    // 2024: Ash Wednesday on the 14th of February, and the 29th is a day of Lent.
    expect(on("2024-02-14")).toBe("Lent 1: JOL 2, Ash Wednesday");
    expect(on("2024-02-29")).toBe("Lent 16: JHN 3, 31 days to Easter");
    expect(on("2024-03-31")).toBe("Easter 1: JHN 20, Easter Day");
    // 2008, as early as it has been in living memory: Lent begins on the 6th of February.
    expect(on("2008-02-06")).toBe("Lent 1: JOL 2, Ash Wednesday");
    expect(on("2008-05-11")).toBe("Easter 50: ACT 2, Pentecost");
    // 2038, as late as it can be: Pentecost is on the 13th of June.
    expect(on("2038-03-10")).toBe("Lent 1: JOL 2, Ash Wednesday");
    expect(on("2038-06-13")).toBe("Easter 50: ACT 2, Pentecost");
  });

  it("has a chapter for every day of every year's seasons, and no season at once with another", () => {
    for (let day = "2020-01-01"; day < "2040-01-01"; day = addDays(day, 1)) {
      const season = seasonOn(day);
      if (season === null) continue;
      const { book, chapter } = season.reading;
      expect(chapter, day).toBeGreaterThan(0);
      expect(chapter, day).toBeLessThanOrEqual(CHAPTERS[book] ?? 0);
      expect(season.said, day).not.toBe("");
      // The day of the season goes up by one from the day before, or begins a season.
      const before = seasonOn(addDays(day, -1));
      expect(season.day, day).toBe(before?.id === season.id ? before.day + 1 : 1);
    }
  });
});

describe("the lists", () => {
  it("are as long as their seasons, of real chapters, none twice in a season", () => {
    expect(SEASON_READINGS.advent).toHaveLength(28);
    expect(SEASON_READINGS.christmas).toHaveLength(12);
    expect(SEASON_READINGS.lent).toHaveLength(39);
    expect(SEASON_READINGS["holy-week"]).toHaveLength(7);
    expect(SEASON_READINGS.easter).toHaveLength(50);
    for (const list of Object.values(SEASON_READINGS)) {
      expect(new Set(list).size).toBe(list.length);
      for (const reference of list) {
        const [book = "", chapter] = reference.split(" ");
        expect(Number(chapter), reference).toBeGreaterThan(0);
        expect(Number(chapter), reference).toBeLessThanOrEqual(CHAPTERS[book] ?? 0);
      }
    }
  });
});
