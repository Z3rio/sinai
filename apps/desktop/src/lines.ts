// Who says each line of the Bible, for reading aloud by a cast: every chapter as a list of lines,
// each the narrator's or one speaker's. The lists are data/lines, made by scripts/lines.mjs from
// Glyssen's list of who speaks where; there is one for each translation in LISTS, and in any other
// a verse is one line, the narrator's.

import { smallCapitals } from "./text";
import type { Location, Verse } from "./types";

/** One who speaks: the name to show, and the voice in the natural pack that reads them. */
export interface Speaker {
  name: string;
  voice: string;
}

/** A line to read: a verse, or the part of it that one person says. */
export interface Line {
  verse: number;
  /** As it is said: the divine name as a word, not in capitals. */
  text: string;
  /** As it is written, letter for letter as long. */
  shown: string;
  /** Who says it; null for the narrator. */
  who: Speaker | null;
}

/** The voice of the narrator. */
export const NARRATOR = "spencer";

/** By book and chapter: verse, where in its words, who (from 1 in the cast; 0 the narrator), … */
type Turns = Partial<Record<string, Partial<Record<string, number[]>>>>;

const LISTS: Record<string, () => Promise<{ default: unknown }>> = {
  kjv: () => import("./data/lines/kjv.json"),
  bsb: () => import("./data/lines/bsb.json"),
};

let cast: Speaker[] = [];
const loaded = new Map<string, Turns>();

/** Fetches who speaks in `translation`. True if that is known and was not here already. */
export async function loadLines(translation: string): Promise<boolean> {
  const list = LISTS[translation];
  if (list === undefined || loaded.has(translation)) return false;
  try {
    const [people, turns] = await Promise.all([import("./data/lines/cast.json"), list()]);
    if (cast.length === 0) {
      cast = (people.default as [string, string][]).map(([name, voice]) => ({ name, voice }));
    }
    loaded.set(translation, turns.default as Turns);
    return true;
  } catch {
    // Without the list the narrator reads it all.
    return false;
  }
}

/** For tests: forgets every list. */
export function forgetLines(): void {
  loaded.clear();
}

/**
 * What is read of a verse: its words, without headings, footnotes or the verse number. The
 * divine name is written in capitals ("LORD"), which some voices would spell out letter by
 * letter, so it is read as a word.
 */
export function spokenText(verse: Verse, say: (divineName: string) => string = smallCapitals) {
  return verse.nodes
    .map((node) => {
      if ("note" in node) return "";
      if ("heading" in node || "break" in node) return " ";
      return node.marks?.includes("divine_name") ? say(node.text) : node.text;
    })
    .join("")
    .replace(/\u00b6/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The chapter as the lines to read, in order, leaving out verses with nothing to say. */
export function linesOf(verses: readonly Verse[], translation?: string, place?: Location): Line[] {
  const turns =
    (translation !== undefined && place !== undefined
      ? loaded.get(translation)?.[place.book]?.[String(place.chapter)]
      : undefined) ?? [];
  const lines: Line[] = [];
  let who: Speaker | null = null;
  let next = 0;
  for (const verse of verses) {
    const text = spokenText(verse);
    const written = spokenText(verse, (name) => name);
    const shown = written.length === text.length ? written : text;
    const say = (from: number, to: number) => {
      const said = text.slice(from, to).trim();
      if (said !== "")
        lines.push({ verse: verse.number, text: said, shown: shown.slice(from, to).trim(), who });
    };
    let from = 0;
    for (; (turns[next] ?? Number.POSITIVE_INFINITY) <= verse.number; next += 3) {
      const at = Math.min(turns[next + 1] ?? 0, text.length);
      if (turns[next] === verse.number) {
        say(from, at);
        from = at;
      }
      who = cast[(turns[next + 2] ?? 0) - 1] ?? null;
    }
    say(from, text.length);
  }
  return lines;
}

/** How long a word takes to say, in letters: its own, and the pause after it. */
const weight = (word: string) =>
  word.length +
  1 +
  (/[.?!][”’)]*$/.test(word) ? 7 : /;[”’)]*$/.test(word) ? 6 : /[,:][”’)]*$/.test(word) ? 4 : 0);

/** How many of `words` have been begun when `part` (0 to 1) of them has been heard. */
export function wordsBegun(words: readonly string[], part: number): number {
  const weights = words.map((word, index) =>
    index === words.length - 1 ? word.length : weight(word),
  );
  const heard = part * weights.reduce((sum, one) => sum + one, 0);
  let before = 0;
  let begun = 0;
  for (const one of weights) {
    if (before > heard) break;
    before += one;
    begun++;
  }
  return begun;
}
