import { useEffect, useState } from "react";
import { chapterNames, namesInText } from "./api";
import type { Location, Mention, NamedWord, Relation } from "./types";

/** The people and places a chapter names, or none when they cannot be had. */
export async function loadChapterNames(place: Location, module?: string): Promise<Mention[]> {
  try {
    const found = await chapterNames(place.book, place.chapter, module);
    return Array.isArray(found) ? found : [];
  } catch {
    // Reading goes on without them: the module may be missing, or the chapter not in it.
    return [];
  }
}

/**
 * The words of a chapter that name people and places, in a translation without Strong's numbers,
 * or none when they cannot be had.
 */
export async function loadNamesInText(place: Location, module?: string): Promise<NamedWord[]> {
  try {
    const found = await namesInText(place.book, place.chapter, module);
    return Array.isArray(found) ? found : [];
  } catch {
    return [];
  }
}

/** Something fetched for a chapter: null until it is there, and with no place given. */
function useForChapter<T>(
  place: Location | null,
  also: string,
  load: (place: Location) => Promise<readonly T[]>,
): readonly T[] | null {
  const [loaded, setLoaded] = useState<{ key: string; found: readonly T[] }>({
    key: "",
    found: [],
  });
  const key = place === null ? "" : `${place.book} ${place.chapter} ${also}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: fetched again only for a new place
  useEffect(() => {
    if (place === null) return;
    let current = true;
    void load(place).then((found) => {
      if (current) setLoaded({ key, found });
    });
    return () => {
      current = false;
    };
  }, [key]);
  return place !== null && loaded.key === key ? loaded.found : null;
}

/**
 * The people and places a chapter of `module` names, fetched when either changes: null until they
 * are there, and with no place given.
 */
export function useChapterNames(
  place: Location | null,
  module: string | undefined,
): readonly Mention[] | null {
  return useForChapter(place, module ?? "", (at) => loadChapterNames(at, module));
}

/**
 * The words of a chapter that name people and places in `module`, a translation without Strong's
 * numbers: null until they are there, and with no place given.
 */
export function useNamesInText(
  place: Location | null,
  module: string | undefined,
): readonly NamedWord[] | null {
  return useForChapter(place, module ?? "", (at) => loadNamesInText(at, module));
}

/**
 * Where a word in a verse finds who or what it names: by its Strong's number in a translation that
 * has them, by the word itself in one that does not.
 */
export const nameKey = (verse: number, strongOrWord: string) => `${verse} ${strongOrWord}`;

/**
 * The people and places by verse and Strong's number, or by verse and word. A name a verse uses
 * for two people (rare) keeps both, the one named most often first, as the app gives them.
 */
export function namesByWord(
  mentions: readonly (Mention | NamedWord)[],
): ReadonlyMap<string, readonly (Mention | NamedWord)[]> {
  const found = new Map<string, (Mention | NamedWord)[]>();
  for (const mention of mentions) {
    const key = nameKey(mention.verse, "strong" in mention ? mention.strong : mention.word);
    const list = found.get(key);
    if (list === undefined) found.set(key, [mention]);
    else list.push(mention);
  }
  return found;
}

/** What the text says of a name in it, for whoever finds it on the page (`namesOnPage`). */
export const nameAttributes = (found: readonly (Mention | NamedWord)[]) => ({
  "data-name": found.map((mention) => mention.id).join(" "),
  "data-called": found[0]?.name,
  "data-named": found[0]?.kind,
  "data-about": found[0] !== undefined && "about" in found[0] ? found[0].about : undefined,
});

/** Someone or somewhere named in verses on the page, with the name that opens their card. */
export interface NameOnPage {
  id: string;
  name: string;
  kind: Mention["kind"];
  element: HTMLElement;
}

/**
 * Who and what verses `from` to `to` of the text in `page` name, each once, in order. Two of one
 * name are told apart by who they are, where the text knows it.
 */
export function namesOnPage(page: HTMLElement | null, from: number, to: number): NameOnPage[] {
  const found = new Map<string, NameOnPage>();
  for (const element of page?.querySelectorAll<HTMLElement>("[data-name]") ?? []) {
    const verse = Number(element.closest<HTMLElement>("[data-v]")?.dataset.v);
    const id = element.dataset.name?.split(" ")[0];
    if (id === undefined || !(verse >= from && verse <= to) || found.has(id)) continue;
    const name = element.dataset.called ?? element.textContent;
    const kind = element.dataset.named === "place" ? "place" : "person";
    found.set(id, { id, name, kind, element });
  }
  const names = [...found.values()];
  return names.map((one) => {
    const { about } = one.element.dataset;
    const alone = names.every(({ id, name }) => id === one.id || name !== one.name);
    return alone || about === undefined ? one : { ...one, name: `${one.name}, ${about}` };
  });
}

const RUN = /[\p{Alphabetic}\p{N}]+/gu;
const UPPER = /^\p{Uppercase}/u;

/**
 * Where the words of a text are, as names are looked for in a translation without Strong's
 * numbers: runs of letters and digits, except that capitalised words joined by a hyphen are one
 * (`Beer-Seba`). The same cut as `name_words` in `crates/core/src/study/names.rs`, which found
 * the words: change both together. A name that goes on in small letters after its hyphen
 * (`Beth-shemesh`) is two here, joined where the app found it whole (`namedWords`).
 */
export function nameWords(text: string): { start: number; end: number }[] {
  const found: { start: number; end: number }[] = [];
  for (const match of text.matchAll(RUN)) {
    const start = match.index;
    const end = start + match[0].length;
    const last = found.at(-1);
    if (
      last !== undefined &&
      text.slice(last.end, start) === "-" &&
      UPPER.test(text.slice(last.start)) &&
      UPPER.test(match[0])
    ) {
      last.end = end;
    } else {
      found.push({ start, end });
    }
  }
  return found;
}

/** Who and what a chapter names, each once, with the verses that name them, in order. */
export interface Named {
  id: string;
  name: string;
  kind: Mention["kind"];
  about?: string | undefined;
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
        about: mention.about,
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
