// The seasons of the church's year that Today names: Advent, the twelve days of Christmas, Lent,
// Holy Week, and Easter to Pentecost. Each has a short list made by hand, one chapter for each of
// its days, and the dates are worked out here, Easter by the Western reckoning (the Gregorian
// calendar's). Nothing is kept: the day's chapter is read like any other, and a day not read is
// not spoken of.

import { addDays, daysBetween } from "./plans";
import type { Location } from "./types";

export type SeasonId = "advent" | "christmas" | "lent" | "holy-week" | "easter";

/** A day of a season. */
export interface SeasonDay {
  id: SeasonId;
  /** What the season is called. */
  name: string;
  /** The day of the season, from 1. */
  day: number;
  /** What the day is called, or how far it is to the feast: "Good Friday", "9 days to Easter". */
  said: string;
  /** The chapter for the day. */
  reading: Location;
}

/**
 * Advent, counted back from Christmas Eve: the season is 22 to 28 days long, so a short one
 * begins further down the list and every year ends on the same chapters.
 */
const ADVENT = [
  "ISA 2",
  "ISA 7",
  "ISA 11",
  "ISA 35",
  "ISA 40",
  "ISA 42",
  "ISA 52",
  "ISA 61",
  "ISA 64",
  "JER 23",
  "JER 33",
  "MIC 5",
  "ZEC 9",
  "MAL 3",
  "PSA 24",
  "PSA 72",
  "PSA 130",
  "ROM 13",
  "ROM 15",
  "1TH 5",
  "MAT 24",
  "MAT 3",
  "MRK 1",
  "LUK 3",
  "REV 22",
  "ISA 9",
  "LUK 1",
  "MAT 1",
];

/** The twelve days, from Christmas Day to the eve of Epiphany. */
const CHRISTMAS = [
  "LUK 2",
  "JHN 1",
  "1JN 1",
  "MAT 2",
  "HEB 1",
  "TIT 2",
  "PSA 90",
  "PHP 2",
  "GAL 4",
  "COL 1",
  "PSA 98",
  "ISA 60",
];

/** Lent, from Ash Wednesday to the day before Palm Sunday. */
const LENT = [
  "JOL 2",
  "PSA 51",
  "ISA 58",
  "MAT 4",
  "MAT 5",
  "MAT 6",
  "MAT 7",
  "DEU 8",
  "PSA 32",
  "JON 3",
  "LUK 15",
  "LUK 18",
  "PSA 139",
  "ISA 55",
  "NUM 21",
  "JHN 3",
  "JHN 4",
  "PSA 63",
  "ROM 5",
  "ROM 6",
  "ROM 8",
  "MRK 8",
  "MRK 9",
  "MRK 10",
  "JHN 6",
  "JHN 8",
  "JHN 9",
  "JHN 10",
  "JHN 11",
  "EZK 37",
  "PSA 42",
  "ISA 43",
  "HEB 4",
  "HEB 12",
  "PHP 3",
  "2CO 5",
  "LAM 3",
  "ISA 53",
  "JHN 12",
];

/** Holy Week, the days as Mark tells them; the supper from John, and a psalm for the day of rest. */
const HOLY_WEEK: readonly [string, string][] = [
  ["Palm Sunday", "MRK 11"],
  ["Monday of Holy Week", "MRK 12"],
  ["Tuesday of Holy Week", "MRK 13"],
  ["Wednesday of Holy Week", "MRK 14"],
  ["Maundy Thursday", "JHN 13"],
  ["Good Friday", "MRK 15"],
  ["Holy Saturday", "PSA 16"],
];

/** The fifty days from Easter Day to Pentecost; the fortieth is Ascension Day. */
const EASTER = [
  "JHN 20",
  "MAT 28",
  "MRK 16",
  "LUK 24",
  "JHN 21",
  "1CO 15",
  "PSA 118",
  "ROM 6",
  "ROM 8",
  "COL 3",
  "EPH 1",
  "EPH 2",
  "1PE 1",
  "PSA 16",
  "1JN 1",
  "1JN 2",
  "1JN 3",
  "1JN 4",
  "1JN 5",
  "ISA 25",
  "PSA 23",
  "JHN 10",
  "JHN 14",
  "JHN 15",
  "JHN 16",
  "JHN 17",
  "REV 1",
  "REV 5",
  "JOB 19",
  "HOS 6",
  "PHP 3",
  "2CO 4",
  "1TH 4",
  "REV 21",
  "PSA 30",
  "ISA 12",
  "HEB 2",
  "PHP 2",
  "DAN 7",
  "ACT 1",
  "PSA 47",
  "PSA 110",
  "EPH 4",
  "HEB 4",
  "JHN 7",
  "EZK 37",
  "JOL 2",
  "GAL 5",
  "1CO 12",
  "ACT 2",
];

/** Every season's chapters, for what checks them. */
export const SEASON_READINGS: Record<SeasonId, readonly string[]> = {
  advent: ADVENT,
  christmas: CHRISTMAS,
  lent: LENT,
  "holy-week": HOLY_WEEK.map(([, reading]) => reading),
  easter: EASTER,
};

const ORDINALS = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
  "eleventh",
  "twelfth",
];

const date = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/**
 * Easter Day of a year, as `2026-04-05`: the Sunday after the first full moon of spring as the
 * Western churches reckon it, by the Gregorian calendar (the "anonymous" computation). The
 * Eastern churches reckon by the Julian calendar and often keep it later.
 */
export function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return date(year, Math.floor(n / 31), (n % 31) + 1);
}

/** The first day of Advent in a year: the fourth Sunday before Christmas Day. */
export function adventSunday(year: number): string {
  const christmas = date(year, 12, 25);
  // The Sunday before Christmas Day (a week before, when it is itself a Sunday), then three more.
  const weekday = new Date(`${christmas}T00:00Z`).getUTCDay();
  return addDays(christmas, -(weekday === 0 ? 7 : weekday) - 21);
}

function reading(reference: string | undefined): Location | null {
  const [book, chapter] = (reference ?? "").split(" ");
  return book === undefined || chapter === undefined ? null : { book, chapter: Number(chapter) };
}

const daysTo = (days: number, feast: string) =>
  `${days} ${days === 1 ? "day" : "days"} to ${feast}`;

/** The day of a season a date written `2026-12-25` falls on; null outside the seasons. */
export function seasonOn(today: string): SeasonDay | null {
  const year = Number(today.slice(0, 4));
  const of = (
    id: SeasonId,
    name: string,
    day: number,
    said: string,
    reference: string | undefined,
  ): SeasonDay | null => {
    const chapter = reading(reference);
    return chapter === null ? null : { id, name, day, said, reading: chapter };
  };

  // The twelve days run over the new year: the first five days of January are the last of them.
  const christmas =
    today >= date(year, 12, 25)
      ? date(year, 12, 25)
      : today <= date(year, 1, 5)
        ? date(year - 1, 12, 25)
        : null;
  if (christmas !== null) {
    const day = daysBetween(christmas, today) + 1;
    return of(
      "christmas",
      "Christmas",
      day,
      day === 1 ? "Christmas Day" : `The ${ORDINALS[day - 1]} day of Christmas`,
      CHRISTMAS[day - 1],
    );
  }

  const start = adventSunday(year);
  if (today >= start) {
    const left = daysBetween(today, date(year, 12, 25));
    return of(
      "advent",
      "Advent",
      daysBetween(start, today) + 1,
      left === 1 ? "Christmas Eve" : today === start ? "Advent Sunday" : daysTo(left, "Christmas"),
      ADVENT[ADVENT.length - left],
    );
  }

  const from = daysBetween(easter(year), today);
  if (from >= -46 && from <= -8) {
    const day = from + 47;
    return of(
      "lent",
      "Lent",
      day,
      day === 1 ? "Ash Wednesday" : daysTo(-from, "Easter"),
      LENT[day - 1],
    );
  }
  if (from >= -7 && from <= -1) {
    const [said, reference] = HOLY_WEEK[from + 7] ?? [];
    return of("holy-week", "Holy Week", from + 8, said ?? "", reference);
  }
  if (from >= 0 && from <= 49) {
    const day = from + 1;
    return of(
      "easter",
      "Easter",
      day,
      day === 1
        ? "Easter Day"
        : day === 40
          ? "Ascension Day"
          : day === 50
            ? "Pentecost"
            : daysTo(50 - day, "Pentecost"),
      EASTER[from],
    );
  }
  return null;
}
