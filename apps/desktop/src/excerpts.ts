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

function chapterOf(translation: string, book: string, chapter: number): Promise<Chapter> {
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
