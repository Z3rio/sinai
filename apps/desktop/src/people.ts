import { useEffect, useState } from "react";
import { chapterNames } from "./api";
import type { Location, Mention, Relation } from "./types";

/** The people and places a chapter names, or none when they cannot be had. */
export async function loadChapterNames(place: Location): Promise<Mention[]> {
  try {
    const found = await chapterNames(place.book, place.chapter);
    return Array.isArray(found) ? found : [];
  } catch {
    // Reading goes on without them: the module may be missing, or the chapter not in it.
    return [];
  }
}

/**
 * The people and places a chapter names, fetched when the chapter changes: null until they are
 * there, and with no place given.
 */
export function useChapterNames(place: Location | null): readonly Mention[] | null {
  const [names, setNames] = useState<{ key: string; found: readonly Mention[] }>({
    key: "",
    found: [],
  });
  const key = place === null ? "" : `${place.book} ${place.chapter}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: fetched again only for a new place
  useEffect(() => {
    if (place === null) return;
    let current = true;
    void loadChapterNames(place).then((found) => {
      if (current) setNames({ key: `${place.book} ${place.chapter}`, found });
    });
    return () => {
      current = false;
    };
  }, [key]);
  return place !== null && names.key === key ? names.found : null;
}

/** Where a word in a verse, by its Strong's number, finds who or what it names. */
export const nameKey = (verse: number, strong: string) => `${verse} ${strong}`;

/**
 * The people and places by verse and Strong's number. A name a verse uses for two people (rare)
 * keeps both, the one named most often first, as the module gives them.
 */
export function namesByWord(mentions: readonly Mention[]): ReadonlyMap<string, readonly Mention[]> {
  const found = new Map<string, Mention[]>();
  for (const mention of mentions) {
    const key = nameKey(mention.verse, mention.strong);
    const list = found.get(key);
    if (list === undefined) found.set(key, [mention]);
    else list.push(mention);
  }
  return found;
}

/** Who and what a chapter names, each once, with the verses that name them, in order. */
export interface Named {
  id: string;
  name: string;
  kind: Mention["kind"];
  verses: number[];
}

export function namedInChapter(mentions: readonly Mention[]): Named[] {
  const found = new Map<string, Named>();
  for (const mention of mentions) {
    const known = found.get(mention.id);
    if (known === undefined) {
      found.set(mention.id, {
        id: mention.id,
        name: mention.name,
        kind: mention.kind,
        verses: [mention.verse],
      });
    } else if (!known.verses.includes(mention.verse)) {
      known.verses.push(mention.verse);
    }
  }
  return [...found.values()];
}

/** How the card names each kind of relative, one and many. */
export const RELATIONS: readonly { relation: Relation; one: string; many: string }[] = [
  { relation: "father", one: "Father", many: "Fathers" },
  { relation: "mother", one: "Mother", many: "Mothers" },
  { relation: "partner", one: "Married to", many: "Married to" },
  { relation: "sibling", one: "Brother or sister", many: "Brothers and sisters" },
  { relation: "child", one: "Child", many: "Children" },
];
