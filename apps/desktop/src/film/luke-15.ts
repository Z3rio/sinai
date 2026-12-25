// Luke 15 in pictures and sounds, on the words of the King James Version: the three parables of
// what was lost and is found, the sheep, the piece of silver and the younger son. Jesus is seen only
// far off and from behind, a man in a cloak who sits and teaches.

import { type At, BURN, type Scene, type Single, type Story, WIND } from "./film";
import lines from "./luke-15.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is only ever what is lost and
// found: the one sheep, the one piece of silver, the cloak of the younger son.
const GOLD = oklch(0.8, 0.16, 78);
const LAMP = oklch(0.84, 0.16, 80);

const TONES = {
  hill: { paper: oklch(0.94, 0.04, 95), ink: oklch(0.26, 0.075, 262), ember: GOLD, dusk: 0 },
  evening: { paper: oklch(0.89, 0.075, 58), ink: oklch(0.22, 0.075, 268), ember: GOLD, dusk: 0.3 },
  night: { paper: oklch(0.78, 0.045, 255), ink: oklch(0.14, 0.055, 268), ember: GOLD, dusk: 0.5 },
  dawn: { paper: oklch(0.94, 0.075, 82), ink: oklch(0.26, 0.07, 262), ember: GOLD, dusk: 0 },
  room: { paper: oklch(0.68, 0.05, 268), ink: oklch(0.12, 0.05, 272), ember: LAMP, dusk: 0.55 },
  lit: { paper: oklch(0.93, 0.08, 80), ink: oklch(0.17, 0.055, 272), ember: LAMP, dusk: 0.2 },
  farm: { paper: oklch(0.95, 0.055, 88), ink: oklch(0.27, 0.07, 258), ember: GOLD, dusk: 0 },
  feast: { paper: oklch(0.86, 0.07, 25), ink: oklch(0.17, 0.06, 285), ember: GOLD, dusk: 0.4 },
  spent: { paper: oklch(0.72, 0.03, 275), ink: oklch(0.13, 0.05, 275), ember: GOLD, dusk: 0.55 },
  famine: { paper: oklch(0.92, 0.1, 70), ink: oklch(0.24, 0.07, 268), ember: GOLD, dusk: 0.1 },
  mire: { paper: oklch(0.84, 0.035, 112), ink: oklch(0.2, 0.06, 268), ember: GOLD, dusk: 0.3 },
  dusk: { paper: oklch(0.8, 0.045, 268), ink: oklch(0.14, 0.055, 270), ember: GOLD, dusk: 0.5 },
} satisfies Record<string, Tone>;

const DUST: Scene["bits"] = [3, 0.05, 0.8, 0.16];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // They drew near, and the others murmured.
  {
    art: "01-near",
    at: 0,
    tone: "hill",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.66, 0.33, 1.6],
    ],
  },
  {
    art: "02-murmur",
    at: [1],
    tone: "hill",
    cam: [
      [0, 0.4, 0.55, 1.4],
      [1, 0.62, 0.4, 1.2],
    ],
  },
  {
    art: "01-near",
    at: [3],
    tone: "hill",
    cam: [
      [0, 0.66, 0.33, 1.6],
      [1, 0.72, 0.25, 2.2],
    ],
  },
  // The sheep.
  {
    art: "03-hundred",
    at: [4],
    tone: "evening",
    cam: [
      [0, 0.32, 0.5, 1],
      [1, 0.5, 0.5, 1.35],
    ],
  },
  {
    art: "04-lost",
    at: [4, "if", -0.3],
    tone: "evening",
    cam: [
      [0, 0.72, 0.36, 2],
      [1, 0.55, 0.45, 1.1],
    ],
  },
  {
    art: "03-hundred",
    at: [4, "doth", -0.3],
    tone: "evening",
    cam: [
      [0, 0.6, 0.55, 1.4],
      [1, 0.62, 0.35, 1.7],
    ],
  },
  {
    art: "05-seek",
    at: [4, "go", -0.4],
    tone: "night",
    cam: [
      [0, 0.52, 0.55, 1.3],
      [1, 0.7, 0.3, 1.7],
    ],
    spots: [[WIND, 0.5, 0.5, 1, 0.8, 0.008, 1.1]],
  },
  {
    art: "06-shoulders",
    at: [5],
    tone: "dawn",
    cam: [
      [0, 0.4, 0.24, 1.8],
      [0.5, 0.42, 0.36, 1.4],
      [1, 0.55, 0.45, 1.1],
    ],
  },
  {
    art: "07-rejoice",
    at: [6, "calleth", -0.4],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.53, 0.52, 1.7],
    ],
  },
  {
    art: "08-fold",
    at: [7],
    tone: "night",
    cam: [
      [0, 0.5, 0.25, 1.5],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "08-fold",
    at: [7, "more", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.58, 0.6, 1.8],
    ],
  },
  // The piece of silver.
  {
    art: "09-ten",
    at: [8],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.52, 0.55, 1.5],
    ],
  },
  {
    art: "10-candle",
    at: [8, "doth", -0.3],
    tone: "lit",
    cam: [
      [0, 0.6, 0.58, 1.6],
      [1, 0.5, 0.5, 1],
    ],
    spots: [[BURN, 0.64, 0.6, 0.1, 0.15, 0.015, 1.2]],
  },
  {
    art: "11-sweep",
    at: [8, "sweep", -0.4],
    tone: "lit",
    cam: [
      [0, 0.42, 0.5, 1.15],
      [1, 0.68, 0.58, 1.9],
    ],
    spots: [[BURN, 0.62, 0.6, 0.1, 0.15, 0.015, 1.2]],
  },
  {
    art: "12-found",
    at: [8, "till", -0.2],
    tone: "lit",
    cam: [
      [0, 0.66, 0.3, 1.7],
      [1, 0.55, 0.45, 1.1],
    ],
    spots: [[BURN, 0.78, 0.53, 0.1, 0.15, 0.015, 1.2]],
  },
  {
    art: "13-neighbours",
    at: [9, "calleth", -0.4],
    tone: "lit",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.42, 1.7],
    ],
  },
  {
    art: "12-found",
    at: [10],
    tone: "lit",
    cam: [
      [0, 0.55, 0.45, 1.1],
      [1, 0.66, 0.3, 1.8],
    ],
    spots: [[BURN, 0.78, 0.53, 0.1, 0.15, 0.015, 1.2]],
  },
  {
    art: "08-fold",
    at: [10, "joy", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.2, 1.6],
      [1, 0.55, 0.45, 1.25],
    ],
  },
  // The two sons.
  {
    art: "14-twosons",
    at: [11],
    tone: "farm",
    cam: [
      [0, 0.55, 0.45, 1.25],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "14-twosons",
    at: [13],
    tone: "farm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.38, 0.52, 1.7],
    ],
  },
  {
    art: "15-divided",
    at: [13, "divided", -0.8],
    tone: "farm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.45, 0.45, 1.35],
    ],
  },
  {
    art: "15-divided",
    at: [14],
    tone: "farm",
    cam: [
      [0, 0.45, 0.45, 1.35],
      [1, 0.62, 0.5, 1.7],
    ],
  },
  {
    art: "16-journey",
    at: [14, "took", -0.4],
    tone: "evening",
    cam: [
      [0, 0.24, 0.55, 1.4],
      [1, 0.7, 0.42, 1.7],
    ],
  },
  // The far country.
  {
    art: "17-riotous",
    at: [14, "wasted", -0.6],
    tone: "feast",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.47, 0.45, 1.5],
    ],
  },
  {
    art: "17-riotous",
    at: [14, null, 0.3],
    tone: "spent",
    cam: [
      [0, 0.47, 0.45, 1.5],
      [1, 0.45, 0.55, 1.9],
    ],
  },
  {
    art: "18-famine",
    at: [15, "there", -0.3],
    tone: "famine",
    cam: [
      [0, 0.6, 0.35, 1.3],
      [1, 0.55, 0.5, 1],
    ],
    bits: DUST,
  },
  {
    art: "18-famine",
    at: [16],
    tone: "famine",
    cam: [
      [0, 0.55, 0.5, 1],
      [1, 0.6, 0.58, 1.8],
    ],
    bits: DUST,
  },
  {
    art: "19-swine",
    at: [16, "sent", -0.5],
    tone: "mire",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.52, 0.55, 1.6],
    ],
  },
  {
    art: "20-husks",
    at: [17],
    tone: "mire",
    cam: [
      [0, 0.62, 0.68, 1.7],
      [1, 0.5, 0.5, 1],
    ],
  },
  // He came to himself.
  {
    art: "21-came",
    at: [18],
    tone: "evening",
    cam: [
      [0, 0.32, 0.5, 1.5],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "21-came",
    at: [19],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.73, 0.3, 1.9],
    ],
  },
  {
    art: "22-arise",
    at: [19, "say", -0.6],
    tone: "evening",
    cam: [
      [0, 0.52, 0.6, 1.6],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "22-arise",
    at: [20],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.7, 0.35, 1.7],
    ],
  },
  // Home.
  {
    art: "23-ran",
    at: [21, "But", -0.3],
    tone: "evening",
    cam: [
      [0, 0.7, 0.45, 2],
      [1, 0.45, 0.5, 1.05],
    ],
  },
  {
    art: "24-neck",
    at: [21, "fell", -0.4],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.45, 1.4],
    ],
  },
  {
    art: "24-neck",
    at: [22],
    tone: "evening",
    cam: [
      [0, 0.5, 0.45, 1.4],
      [1, 0.53, 0.48, 1.8],
    ],
  },
  {
    art: "25-robe",
    at: [23],
    tone: "lit",
    cam: [
      [0, 0.5, 0.45, 1.3],
      [0.55, 0.55, 0.45, 1.3],
      [1, 0.76, 0.5, 1.8],
    ],
  },
  {
    art: "26-merry",
    at: [24],
    tone: "lit",
    cam: [
      [0, 0.75, 0.55, 1.5],
      [1, 0.55, 0.45, 1.15],
    ],
  },
  {
    art: "24-neck",
    at: [25],
    tone: "evening",
    cam: [
      [0, 0.53, 0.48, 1.7],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "26-merry",
    at: [25, "And", -0.3],
    tone: "lit",
    cam: [
      [0, 0.3, 0.4, 1.6],
      [1, 0.5, 0.38, 1.2],
    ],
  },
  // The elder son.
  {
    art: "27-field",
    at: [26],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.38, 0.48, 1.4],
    ],
  },
  {
    art: "27-field",
    at: [26, "heard", -0.4],
    tone: "dusk",
    cam: [
      [0, 0.38, 0.48, 1.4],
      [1, 0.72, 0.36, 1.9],
    ],
  },
  {
    art: "28-servant",
    at: [27],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.5, 1.35],
    ],
  },
  {
    art: "28-servant",
    at: [28],
    tone: "dusk",
    cam: [
      [0, 0.55, 0.5, 1.35],
      [1, 0.68, 0.42, 1.8],
    ],
  },
  {
    art: "26-merry",
    at: [28, "and", -0.3],
    tone: "lit",
    cam: [
      [0, 0.5, 0.3, 1.7],
      [1, 0.52, 0.55, 1.5],
    ],
  },
  {
    art: "29-angry",
    at: [29],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.3, 0.5, 1.5],
    ],
  },
  {
    art: "29-angry",
    at: [29, "therefore", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.72, 0.48, 1.6],
    ],
  },
  {
    art: "30-intreat",
    at: [30],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.58, 1.4],
    ],
  },
  {
    art: "30-intreat",
    at: [31],
    tone: "dusk",
    cam: [
      [0, 0.55, 0.58, 1.4],
      [1, 0.6, 0.42, 2],
    ],
  },
  {
    art: "31-thine",
    at: [32],
    tone: "dusk",
    cam: [
      [0, 0.54, 0.55, 1.9],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "32-found",
    at: [33],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.3],
    ],
  },
  {
    art: "32-found",
    at: [33, "for", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.55, 1.3],
      [0.45, 0.55, 0.42, 1.9],
      [1, 0.55, 0.4, 2.1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.2,
  3: 1.4,
  4: 1.6,
  5: 1.2,
  7: 1.6,
  8: 2.4,
  9: 1.2,
  10: 1.6,
  11: 2.6,
  13: 1.2,
  14: 1.6,
  15: 1.8,
  16: 1.2,
  18: 2.2,
  19: 1,
  21: 2.2,
  22: 1.6,
  23: 1.6,
  25: 1.4,
  26: 2.6,
  28: 1,
  29: 1.6,
  30: 1.4,
  32: 2,
  33: 1.4,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  green: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.25],
    [[3, null, 0.4], 0.25],
    [[4], 0],
    [[10, null, 0.6], 0],
    [[11], 0.3],
    [[13, null, 0.3], 0.25],
    [[14, "took", 0], 0],
  ],
  dusk: [
    [[3, null, 0.4], 0],
    [[4], 0.4],
    [[4, "go", -0.4], 0.4],
    [[4, "go", 0.6], 0],
    [[17, null, 0.6], 0],
    [[18], 0.35],
    [[22, null, 0.4], 0.35],
    [[23], 0],
    [[25, null, 0.6], 0],
    [[26], 0.35],
    [[28], 0.3],
    [[28, "and", 0], 0],
  ],
  night: [
    [[4, "go", -0.4], 0],
    [[4, "go", 0.6], 0.45],
    [[5], 0.3],
    [[5, null, 0.4], 0],
    [[6, null, 0.4], 0],
    [[7], 0.4],
    [[7, null, 0.6], 0.4],
    [[8], 0.15],
    [[10], 0.15],
    [[10, "joy", 0], 0.4],
    [[10, null, 0.8], 0.4],
    [[11], 0],
    [[28, null, 0.4], 0],
    [[29], 0.35],
    [[33, null, 6], 0.35],
  ],
  hall: [
    [[14, "wasted", -0.6], 0],
    [[14, "wasted", 0.2], 0.4],
    [[14, null, 0.4], 0.4],
    [[15, "there", -0.3], 0],
    [[23, null, 0.3], 0],
    [[24], 0.25],
    [[25, "And", -0.3], 0.25],
    [[25, null, 0.4], 0.45],
    [[26], 0.1],
    [[28, "and", -0.3], 0.1],
    [[28, "and", 0.4], 0.3],
    [[28, null, 0.3], 0.3],
    [[29], 0.1],
    [[33, null, 4], 0.1],
    [[33, null, 8], 0],
  ],
  dry: [
    [[15, "there", -0.3], 0],
    [[15, "there", 0.6], 0.45],
    [[16, "sent", -0.5], 0.45],
    [[16, null, 0.3], 0.2],
    [[17, null, 0.4], 0.2],
    [[18], 0],
  ],
  unease: [
    [[16, "sent", -0.5], 0],
    [[16, null, 0.2], 0.3],
    [[17, null, 0.4], 0.3],
    [[18], 0],
    [[28, null, 0.4], 0],
    [[29], 0.3],
    [[31, null, 0.4], 0.3],
    [[32], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["crowd", 2.6, 0.3, -0.2],
  ["crowd", [1], 0.2, 0.3],
  ["herd", [4, "having", -0.2], 0.35, 0],
  ["gust", [4, "if", -0.2], 0.25, 0.2],
  ["steps", [4, "go", -0.2], 0.3, -0.1],
  ["herd", [5, "found", -0.3], 0.25, 0.2],
  ["lyre-day", [5, "rejoicing", -0.5], 0.4, 0],
  ["steps", [6], 0.25, 0],
  ["crowd", [6, "calleth", -0.2], 0.3, 0],
  ["stars", [7, "joy", -0.3], 0.3, 0],
  ["pluck", [8, "lose", -0.1], 0.3, 0.2],
  ["light", [8, "light", -0.2], 0.3, 0],
  ["leaves", [8, "sweep", -0.1], 0.3, -0.1],
  ["lyre-day", [9, "found", -0.3], 0.4, 0],
  ["crowd", [9, "calleth", -0.2], 0.3, 0],
  ["stars", [10, "joy", -0.3], 0.3, 0],
  ["steps", [13], 0.25, 0.1],
  ["gate", [14, "took", -0.3], 0.3, -0.2],
  ["steps", [14, "journey", 0], 0.3, 0.2],
  ["pipe", [14, "wasted", -0.2], 0.4, 0],
  ["crowd", [14, "riotous", -0.3], 0.35, 0],
  ["gust", [15, "there", -0.2], 0.35, 0],
  ["steps", [16], 0.25, 0],
  ["lyre-dark", [17, "and", -0.2], 0.35, 0],
  ["light", [18, "came", -0.3], 0.3, 0],
  ["steps", [19, "say", -0.4], 0.3, 0],
  ["steps", [21], 0.3, -0.2],
  ["haste", [21, "ran", -0.3], 0.4, 0.2],
  ["lyre-day", [21, "fell", -0.2], 0.45, 0],
  ["steps", [23, "Bring", -0.2], 0.25, 0.2],
  ["pipe", [25, "And", -0.2], 0.45, 0],
  ["crowd", [25, "merry", -0.2], 0.3, 0],
  ["hoe1", [26, "field", -0.3], 0.2, -0.2],
  ["steps", [26, "came", -0.2], 0.25, -0.1],
  ["pipe", [26, "musick", -0.4], 0.25, 0.4],
  ["pipe", [28, "and", 0], 0.3, 0],
  ["steps", [29, "came", -0.3], 0.3, 0.2],
  ["lyre-dark", [30, "Lo", -0.2], 0.3, 0],
  ["lyre-day", [32, "Son", -0.3], 0.35, 0],
  ["lyre-end", [33, null, 0.8], 0.9, 0],
];

export const LUKE_15: Story = {
  folder: "luke-15",
  cover: "24-neck",
  lines,
  tones: TONES,
  god: TONES.hill,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
