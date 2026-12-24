// The films there are.
// shortcut: all of them are in the app's own code (about 35 kB each); fetch a film's story when it
// is watched once there are more than a few.

import type { Line } from "../lines";
import type { Location } from "../types";
import { type Film, filmOf, type Story } from "./film";
import { GENESIS_1 } from "./genesis-1";
import { GENESIS_2 } from "./genesis-2";
import { GENESIS_3 } from "./genesis-3";

export const STORIES: Partial<Record<string, Story>> = {
  "kjv GEN 1": GENESIS_1,
  "kjv GEN 2": GENESIS_2,
  "kjv GEN 3": GENESIS_3,
};

/** The film of a chapter in a translation, if there is one for the lines it is read in. */
export const filmFor = (translation: string, place: Location, lines: readonly Line[]) =>
  filmOf(STORIES, translation, place, lines);

export type { Film };
