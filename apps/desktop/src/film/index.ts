// The films there are.
// shortcut: all of them are in the app's own code (about 35 kB each); fetch a film's story when it
// is watched once there are more than a few.

import type { Line } from "../lines";
import type { Location } from "../types";
import { FIRST_KINGS_19 } from "./1-kings-19";
import { FIRST_SAMUEL_17 } from "./1-samuel-17";
import { ACTS_2 } from "./acts-2";
import { ACTS_9 } from "./acts-9";
import { DANIEL_3 } from "./daniel-3";
import { DANIEL_6 } from "./daniel-6";
import { EXODUS_3 } from "./exodus-3";
import { EXODUS_14 } from "./exodus-14";
import { EZEKIEL_37 } from "./ezekiel-37";
import { drawingFile, type Film, filmAt as filmAtIn, filmOf, lay, type Story } from "./film";
import { GENESIS_1 } from "./genesis-1";
import { GENESIS_2 } from "./genesis-2";
import { GENESIS_3 } from "./genesis-3";
import { GENESIS_4 } from "./genesis-4";
import { GENESIS_7 } from "./genesis-7";
import { GENESIS_8 } from "./genesis-8";
import { GENESIS_22 } from "./genesis-22";
import { GENESIS_37 } from "./genesis-37";
import { GENESIS_45 } from "./genesis-45";
import { ISAIAH_53 } from "./isaiah-53";
import { JOB_38 } from "./job-38";
import { JOHN_11 } from "./john-11";
import { JOHN_20 } from "./john-20";
import { JONAH_1 } from "./jonah-1";
import { JONAH_2 } from "./jonah-2";
import { JOSHUA_6 } from "./joshua-6";
import { LUKE_2 } from "./luke-2";
import { LUKE_15 } from "./luke-15";
import { LUKE_24 } from "./luke-24";
import { MARK_4 } from "./mark-4";
import { MARK_15 } from "./mark-15";
import { MATTHEW_14 } from "./matthew-14";
import type { Tone } from "./press";
import { PSALM_23 } from "./psalm-23";
import { REVELATION_21 } from "./revelation-21";

/** In the order of the Bible. */
export const STORIES: Partial<Record<string, Story>> = {
  "kjv GEN 1": GENESIS_1,
  "kjv GEN 2": GENESIS_2,
  "kjv GEN 3": GENESIS_3,
  "kjv GEN 4": GENESIS_4,
  "kjv GEN 7": GENESIS_7,
  "kjv GEN 8": GENESIS_8,
  "kjv GEN 22": GENESIS_22,
  "kjv GEN 37": GENESIS_37,
  "kjv GEN 45": GENESIS_45,
  "kjv EXO 3": EXODUS_3,
  "kjv EXO 14": EXODUS_14,
  "kjv JOS 6": JOSHUA_6,
  "kjv 1SA 17": FIRST_SAMUEL_17,
  "kjv 1KI 19": FIRST_KINGS_19,
  "kjv JOB 38": JOB_38,
  "kjv PSA 23": PSALM_23,
  "kjv ISA 53": ISAIAH_53,
  "kjv EZK 37": EZEKIEL_37,
  "kjv DAN 3": DANIEL_3,
  "kjv DAN 6": DANIEL_6,
  "kjv JON 1": JONAH_1,
  "kjv JON 2": JONAH_2,
  "kjv MAT 14": MATTHEW_14,
  "kjv MRK 4": MARK_4,
  "kjv MRK 15": MARK_15,
  "kjv LUK 2": LUKE_2,
  "kjv LUK 15": LUKE_15,
  "kjv LUK 24": LUKE_24,
  "kjv JHN 11": JOHN_11,
  "kjv JHN 20": JOHN_20,
  "kjv ACT 2": ACTS_2,
  "kjv ACT 9": ACTS_9,
  "kjv REV 21": REVELATION_21,
};

/** The film of a chapter in a translation, if there is one for the lines it is read in. */
export const filmFor = (translation: string, place: Location, lines: readonly Line[]) =>
  filmOf(STORIES, translation, place, lines);

/** The film of a chapter in a translation, if there is one, whatever lines it is read in. */
export const filmAt = (translation: string, place: Location) =>
  filmAtIn(STORIES, translation, place);

/** A film as it is offered: the chapter, how long it is, and the picture that stands for it. */
export interface Showing extends Location {
  /** The film's folder, which the shell knows a fetched film by. */
  folder: string;
  minutes: number;
  cover: string;
  tone: Tone;
}

const showings = new Map<string, readonly Showing[]>();

/** The films there are of a translation's chapters. */
export function filmsIn(translation: string): readonly Showing[] {
  let found = showings.get(translation);
  if (found === undefined) {
    found = Object.entries(STORIES).flatMap(([key, story]) => {
      const [of, book, chapter] = key.split(" ");
      if (of !== translation || book === undefined || story === undefined) return [];
      const { tone } = story.scenes.find(({ art }) => art === story.cover) ?? {};
      return {
        book,
        chapter: Number(chapter),
        folder: story.folder,
        minutes: Math.round(lay(story).total / 60),
        cover: drawingFile(story, story.cover),
        tone: story.tones[tone ?? ""] ?? story.god,
      };
    });
    showings.set(translation, found);
  }
  return found;
}

export type { Film };
