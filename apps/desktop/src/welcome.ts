// The welcome a reader gets the first time Today opens, and what it asks: whether the Bible is
// new to them, and how they like to take it in. Kept on this device with the rest of how the app
// is set (`remember.ts`): there is no account, and nothing is sent anywhere.

import { create } from "zustand";
import { recall, remember } from "./remember";
import type { Book, Location } from "./types";

/** How the reader likes to take the Bible in, which Today puts first. */
export type TakenIn = "read" | "listen" | "watch";

export interface Welcomed {
  /** The welcome is over, gone through or skipped, or was never due: it is not shown again. */
  seen: boolean;
  /** Whether the Bible is new to the reader; null where they have not said. */
  newcomer: boolean | null;
  first: TakenIn;
}

interface WelcomeState extends Welcomed {
  set: (change: Partial<Welcomed>) => void;
}

const WAYS: readonly TakenIn[] = ["read", "listen", "watch"];

function saved(): Welcomed {
  const stored = recall<Partial<Welcomed>>("welcome");
  return {
    seen: stored?.seen === true,
    newcomer: typeof stored?.newcomer === "boolean" ? stored.newcomer : null,
    first: WAYS.find((way) => way === stored?.first) ?? "read",
  };
}

export const useWelcome = create<WelcomeState>()((set, get) => ({
  ...saved(),
  set(change) {
    set(change);
    const { seen, newcomer, first } = get();
    remember("welcome", { seen, newcomer, first });
  },
}));

/**
 * No chapter had been opened here when the app started: a first opening. Looked at before the
 * app remembers where it is.
 */
export const firstOpening = recall("location") === null;

/** Where a reader new to the Bible begins: the shortest account of the life of Jesus. */
export const BEGINS: Location = { book: "MRK", chapter: 1 };

/**
 * Where Today's reading goes on from: where the text stands, except for a reader new to the
 * Bible who has read nothing yet, who begins with Mark where the translation has it.
 */
export function startFrom(
  books: readonly Book[],
  stopped: Location,
  newcomer: boolean | null,
  read: number,
): Location {
  const there = books.find((book) => book.code === BEGINS.book)?.chapters.includes(BEGINS.chapter);
  return newcomer === true && read === 0 && there === true ? BEGINS : stopped;
}
