import apocrypha from "./content/introductions/apocrypha.json";
import newTestament from "./content/introductions/new-testament.json";
import oldTestament from "./content/introductions/old-testament.json";

/** A part of a book, by chapters. */
export interface OutlinePart {
  from: number;
  to: number;
  title: string;
}

/** A well-known passage, within one chapter. */
export interface KnownPassage {
  chapter: number;
  verse: number;
  to?: number;
  title: string;
}

/**
 * What the app says about a book before it is read: written for Sinai, in English, for someone
 * new to the Bible, without taking sides between traditions. Verse numbers are the KJV's.
 */
export interface Introduction {
  /** One sentence. */
  summary: string;
  about: string[];
  /** Who wrote it and when, as far as is known. */
  written: string;
  outline: OutlinePart[];
  passages: KnownPassage[];
}

const ALL: Readonly<Record<string, Introduction>> = {
  ...oldTestament,
  ...newTestament,
  ...apocrypha,
};

export function introductionOf(code: string): Introduction | null {
  return ALL[code] ?? null;
}
