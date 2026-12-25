// Which films are new to a reader: those that were not on Watch the last time they looked there.
// The device keeps the films it has offered, with the rest of how the app is set (`remember.ts`),
// as it keeps the version What is new goes by (`news.ts`): never in the notes, and not synced.

import { create } from "zustand";
import { recall, remember } from "../remember";
import { firstOpening } from "../welcome";
import { STORIES } from "./index";

/**
 * The films there were before Sinai kept what it had offered. A reader from before then has had
 * these on Watch, so only what came after is new to them. Nothing is added here for a new film:
 * it is new by not being in what the reader's device keeps.
 */
export const BEFORE: readonly string[] = [
  "genesis-1",
  "genesis-2",
  "genesis-3",
  "genesis-7",
  "genesis-8",
  "exodus-3",
  "exodus-14",
  "psalm-23",
  "daniel-6",
  "jonah-1",
  "jonah-2",
  "mark-4",
  "mark-15",
  "luke-2",
  "luke-15",
  "john-20",
  "revelation-21",
];

/** Every film there is, by its folder. */
const all = () => Object.values(STORIES).flatMap((story) => story?.folder ?? []);

/**
 * The films a reader had been offered when the app opened, from what the device `kept`: that
 * list; on a first opening every film of `films`, since none is news to someone new; and for a
 * reader from before the list was kept, the films of that time.
 */
export function offeredBefore(
  kept: unknown,
  first: boolean,
  films: readonly string[],
): readonly string[] {
  if (Array.isArray(kept)) return kept.filter((one): one is string => typeof one === "string");
  return first ? films : BEFORE;
}

/** The reader has looked at Watch: every film there is has now been offered. */
export const looked = () => remember("films", all());

/**
 * What had been offered when the app opened. It holds for the whole visit, so a film goes on
 * saying it is new until Sinai is opened again after a look at Watch.
 */
export const useOffered = create<{ offered: ReadonlySet<string> }>()(() => {
  const kept = recall<unknown>("films");
  // Someone new is kept as having seen the films of their day, also if they never open Watch.
  if (kept === null && firstOpening) looked();
  return { offered: new Set(offeredBefore(kept, firstOpening, all())) };
});
