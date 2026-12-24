import { useEffect, useState } from "react";
import { getChapter } from "./api";
import { versesAsText } from "./selection";
import type { Chapter } from "./types";

/** A passage to show the opening words of. A whole chapter shows its first verse. */
export interface ExcerptOf {
  book: string;
  chapter: number;
  from: number | null;
  to: number | null;
}

export const excerptKey = (passage: ExcerptOf) =>
  `${passage.book} ${passage.chapter}:${passage.from ?? 0}-${passage.to ?? 0}`;

// Chapters already fetched, for the translation they came from. Cleared when it changes.
let cache: { translation: string; chapters: Map<string, Promise<Chapter>> } = {
  translation: "",
  chapters: new Map(),
};

/** A chapter of the translation being read, fetched once. */
export function chapterOf(translation: string, book: string, chapter: number): Promise<Chapter> {
  if (cache.translation !== translation) cache = { translation, chapters: new Map() };
  const key = `${book} ${chapter}`;
  let found = cache.chapters.get(key);
  if (found === undefined) {
    found = getChapter(book, chapter);
    found.catch(() => cache.chapters.delete(key));
    cache.chapters.set(key, found);
  }
  return found;
}

/** The text of each passage, in the translation being read, as it arrives. */
export function useExcerpts(
  passages: readonly ExcerptOf[],
  translation: string,
): ReadonlyMap<string, string> {
  const [texts, setTexts] = useState<ReadonlyMap<string, string>>(new Map());
  const wanted = passages.map(excerptKey).join("|");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `wanted` stands for the passages
  useEffect(() => {
    let current = true;
    void Promise.all(
      passages.map(async (passage) => {
        try {
          const chapter = await chapterOf(translation, passage.book, passage.chapter);
          const from = passage.from ?? 1;
          const text = versesAsText(chapter.verses, from, passage.to ?? from, "")
            .split("\n")
            .slice(1)
            .map((line) => (passage.from === passage.to ? line : line.replace(/^\d+ /, "")))
            .join(" ");
          return [excerptKey(passage), text] as const;
        } catch {
          return null;
        }
      }),
    ).then((found) => {
      if (!current) return;
      setTexts(new Map(found.filter((entry) => entry !== null)));
    });
    return () => {
      current = false;
    };
  }, [wanted, translation]);

  return texts;
}

/** A stretch of a verse's text, and whether it is what the verse is shown for. */
export interface Piece {
  text: string;
  hit: boolean;
}

const tagged = new Map<string, Promise<Chapter>>();

/**
 * The text of each verse in the Bible whose words carry Strong's numbers, as it arrives, in
 * pieces: those that put the word `strong` into English, and the rest.
 */
export function useMarkedVerses(
  verses: readonly ExcerptOf[],
  module: string,
  strong: string | undefined,
  /** The translation whose verse numbers `verses` are. */
  counted_as: string,
): ReadonlyMap<string, Piece[]> {
  const [found, setFound] = useState<ReadonlyMap<string, Piece[]>>(new Map());
  const wanted = strong === undefined ? "" : `${strong} ${verses.map(excerptKey).join("|")}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `wanted` stands for the verses
  useEffect(() => {
    if (strong === undefined) return;
    let current = true;
    void Promise.all(
      verses.map(async (verse) => {
        const key = `${module} ${counted_as} ${verse.book} ${verse.chapter}`;
        let chapter = tagged.get(key);
        if (chapter === undefined) {
          chapter = getChapter(verse.book, verse.chapter, module, counted_as);
          chapter.catch(() => tagged.delete(key));
          tagged.set(key, chapter);
        }
        const text = await chapter.catch(() => null);
        const nodes = text?.verses.find((at) => at.number === verse.from)?.nodes ?? [];
        const pieces = nodes.map((node) =>
          "text" in node && !("heading" in node)
            ? { text: node.text, hit: "strong" in node && node.strong?.includes(strong) === true }
            : { text: " ", hit: false },
        );
        return [excerptKey(verse), pieces] as const;
      }),
    ).then((entries) => {
      if (current) setFound(new Map(entries));
    });
    return () => {
      current = false;
    };
  }, [wanted, module, counted_as]);

  return found;
}
