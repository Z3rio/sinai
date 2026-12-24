// Explore: what each study tool has for today. The picks are worked out from the date and from
// what the app already holds (the themes' names, the places on the map, the people a chapter
// names, the words of the day's verse), so nothing is kept and every device picks alike.

import type { Named } from "./people";
import { daysBetween } from "./plans";
import type { MapPlace, ThemeNames } from "./types";

/** A number that goes up by one a day. */
export const dayNumber = (date: string): number => daysBetween("2000-01-01", date);

/** The one of a list whose turn it is on a day; null of an empty list. */
const turnOf = <Item>(list: readonly Item[], date: string): Item | null =>
  list[dayNumber(date) % list.length] ?? null;

/** A theme as it is called, and the theme that opens. */
export interface ThemePick {
  name: string;
  topic: string;
}

/** The day's theme: one of those most readers look for, or of them all where none are singled out. */
export function themeFor(index: ThemeNames, date: string): ThemePick | null {
  const known = index.groups.flatMap((group) => group.topics);
  return turnOf(
    known.length > 0 ? known : index.names.map((name) => ({ name, topic: name })),
    date,
  );
}

/** How many of the most named places take their turn: the ones a reader has heard of. */
export const KNOWN_PLACES = 120;

/** The day's place on the map, of the places as the map has them: the most named first. */
export const placeFor = (places: readonly MapPlace[], date: string): MapPlace | null =>
  turnOf(places.slice(0, KNOWN_PLACES), date);

/** The day's person, of those a chapter names. */
export const personFor = (named: readonly Named[], date: string): Named | null =>
  turnOf(
    named.filter((one) => one.kind === "person"),
    date,
  );

/** A stretch of a verse's English, and the word of the original it stands for, if any. */
interface VerseWord {
  english: string;
  strong?: string;
  added?: boolean;
}

/**
 * The word of a verse to look at: of the ones that stand for a word of the original, the longest
 * in English, which is seldom "and" or "the". The first of equals.
 */
export function wordFor<Word extends VerseWord>(words: readonly Word[]): Word | null {
  let found: Word | null = null;
  for (const word of words) {
    if (word.strong === undefined || word.added) continue;
    if (found === null || letters(word.english) > letters(found.english)) found = word;
  }
  return found;
}

const letters = (text: string) => text.replace(/[^\p{L}]/gu, "").length;
