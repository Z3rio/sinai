// The streak: days in a row kept by reading a chapter, or by going over verses learnt by heart. It
// is worked out from the times of those and nothing of its own is stored, so it follows the reader
// between devices with them. One
// missed day in any seven is a day of rest and does not end the row, and today does not end it
// before it is over.

import { localDate } from "./progress";
import type { ReadChapter } from "./types";

/** A day of the week shown: read on, rested on, still open (today), or missed. */
export type DayState = "read" | "rest" | "open" | "missed";

export interface Streak {
  /** Days in a row up to the last day read, a day of rest counted in. 0 once the row has ended. */
  days: number;
  /** The days of rest in that row. */
  rest: number;
  /** The longest row there has been, the earliest of equals. */
  longest: number;
  /** The days of rest in the longest row. */
  longestRest: number;
  /** Whether the day has been kept: a chapter read today, or verses gone over. */
  today: boolean;
  /** The last seven days, oldest first, ending today. */
  week: { date: string; state: DayState }[];
}

const DAY = 86_400_000;
/** How far apart two days of rest have to be. */
const REST_EVERY = 7;

/** A local date as a count of days, so that summer time cannot make a day 23 hours long. */
const dayOf = (date: string) =>
  Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / DAY;
const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

/** A row of days, with the days of rest inside it. */
interface Row {
  start: number;
  end: number;
  rests: number[];
}

const lengthOf = (row: Row) => row.end - row.start + 1;

/**
 * What follows a row's days wherever the days read stand too. A day of rest is a day in the
 * row and no day of reading, so "18 days of reading" beside "20 days in a row" reads as a
 * mistake; with the rest named it adds up: "20 days in a row, 2 of rest".
 */
export const restOf = (rest: number): string => (rest === 0 ? "" : `, ${rest} of rest`);

const mayRest = (row: Row, day: number) => {
  const last = row.rests.at(-1);
  return last === undefined || day - last >= REST_EVERY;
};

/** A time a day was kept: a chapter read, or verses gone over by heart (`byHeart.ts`). */
export type Kept = Pick<ReadChapter, "read">;

/** The days read on, each once, oldest first. */
const daysOf = (read: readonly Kept[]) =>
  [...new Set(read.map((entry) => dayOf(localDate(entry.read))))].sort((a, b) => a - b);

function rowsOf(days: readonly number[]): Row[] {
  const rows: Row[] = [];
  for (const day of days) {
    const row = rows.at(-1);
    if (row !== undefined && day - row.end === 1) row.end = day;
    else if (row !== undefined && day - row.end === 2 && mayRest(row, row.end + 1)) {
      row.rests.push(row.end + 1);
      row.end = day;
    } else rows.push({ start: day, end: day, rests: [] });
  }
  return rows;
}

export function streakOf(read: readonly Kept[], now: number): Streak {
  const days = daysOf(read);
  const rows = rowsOf(days);
  const today = dayOf(localDate(now));
  const last = rows.at(-1);
  // Yesterday may still turn out to be the day of rest: the row stands until today is over.
  const resting = last !== undefined && today - last.end === 2 && mayRest(last, today - 1);
  const stands = last !== undefined && (today - last.end <= 1 || resting);

  const readOn = new Set(days);
  const rested = new Set(rows.flatMap((row) => row.rests));
  if (resting) rested.add(today - 1);

  const standing = stands ? last : undefined;
  const longest = rows.reduce<Row | undefined>(
    (best, row) => (best === undefined || lengthOf(row) > lengthOf(best) ? row : best),
    undefined,
  );

  return {
    days: standing === undefined ? 0 : lengthOf(standing),
    rest: standing?.rests.length ?? 0,
    longest: longest === undefined ? 0 : lengthOf(longest),
    longestRest: longest?.rests.length ?? 0,
    today: readOn.has(today),
    week: Array.from({ length: 7 }, (_, index) => {
      const day = today - 6 + index;
      const state: DayState = readOn.has(day)
        ? "read"
        : rested.has(day)
          ? "rest"
          : day === today
            ? "open"
            : "missed";
      return { date: dateOf(day), state };
    }),
  };
}

/** The date on which a row of days first became `days` long, or null if none has. */
export function rowReached(read: readonly Kept[], days: number): string | null {
  for (const row of rowsOf(daysOf(read))) {
    if (lengthOf(row) < days) continue;
    const day = row.start + days - 1;
    // A day of rest counts once the day after it has been read.
    return dateOf(row.rests.includes(day) ? day + 1 : day);
  }
  return null;
}
