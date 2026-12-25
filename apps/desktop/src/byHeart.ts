// Verses by heart: the day's share of them and the help they start with. When each is due again,
// at gaps that widen as it is known (1, 2, 4, 7, 14, 30, 60 and 120 days), is worked out in the
// core (`crates/core/src/by_heart.rs`) and kept in the notebook, so it follows the reader between
// devices.

import { localDate } from "./progress";
import type { ByHeart, Passage } from "./types";

/** The most verses gone over in a day: more wait for tomorrow, so a day stays a few minutes. */
export const DAILY = 5;
/** About how long going over one takes. */
const SECONDS_EACH = 40;
/** The longest run of verses taken up at once, as the core allows. */
export const LONGEST = 10;

export const passageKey = (passage: Passage) =>
  `${passage.book} ${passage.chapter}:${passage.verse}-${passage.end_verse}`;

/** The verses still being learnt, not those taken out. */
export const learning = (deck: readonly ByHeart[]): ByHeart[] =>
  deck.filter((verse) => verse.due !== null);

/** Whether a passage is being learnt by heart. */
export const isLearning = (deck: readonly ByHeart[], passage: Passage): boolean =>
  deck.some((verse) => verse.due !== null && passageKey(verse.passage) === passageKey(passage));

/** The verses gone over on a local date. */
export const goneOverOn = (deck: readonly ByHeart[], date: string): ByHeart[] =>
  deck.filter((verse) => verse.gone_over.some((time) => localDate(time) === date));

/**
 * The verses to go over today, the longest waiting first: as many of those due as are left of
 * the day's share. One missed for days is simply due; it does not pile up beyond the share.
 */
export function dueToday(deck: readonly ByHeart[], today: string): ByHeart[] {
  const left = Math.max(0, DAILY - goneOverOn(deck, today).length);
  return deck
    .filter((verse) => verse.due !== null && verse.due <= today)
    .sort((a, b) => (a.due ?? "").localeCompare(b.due ?? "") || a.added - b.added)
    .slice(0, left);
}

/** Every time verses were gone over, which keeps the day as a chapter read does (`streak.ts`). */
export const timesGoneOver = (deck: readonly Pick<ByHeart, "gone_over">[]): { read: number }[] =>
  deck.flatMap((verse) => verse.gone_over.map((read) => ({ read })));

/** The minutes so many verses take to go over: never none. */
export const minutesToGoOver = (verses: number): number =>
  Math.max(1, Math.round((verses * SECONDS_EACH) / 60));

/** The help a verse is shown with, from the most to none. */
export type Help = "words" | "letters" | "gaps" | "none";

/** How much help a verse starts with, by how far along the gaps it has come. */
export function helpFor(step: number): Help {
  if (step === 0) return "words";
  if (step <= 2) return "letters";
  if (step <= 4) return "gaps";
  return "none";
}

/** One step more help: nothing, then gaps, then first letters, then the words. */
export function moreHelp(help: Help): Help {
  return help === "none" ? "gaps" : help === "gaps" ? "letters" : "words";
}

/** The words of a text, every other one hidden, the first always shown. */
export function gapped(text: string): { word: string; hidden: boolean }[] {
  return text
    .split(/\s+/)
    .filter((word) => word !== "")
    .map((word, index) => ({ word, hidden: index % 2 === 1 && /\p{L}/u.test(word) }));
}

/** When a verse is due again, in words: "today", "tomorrow", "in 6 days", or a date. */
export function dueInWords(due: string, today: string): string {
  const days = Math.round(
    (Date.parse(`${due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(
    new Date(`${due}T12:00:00Z`),
  );
}
