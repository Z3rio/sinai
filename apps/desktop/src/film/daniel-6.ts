// Daniel 6 in pictures and sounds, on the words of the King James Version: the decree that cannot
// be changed, Daniel at his open windows, the den of lions and the stone sealed over it, and the
// morning. No angel is shown: only a light from above. What becomes of the accusers is not shown.

import lines from "./daniel-6.json";
import { type At, BURN, INKED, LIGHT, type Scene, type Single, type Story } from "./film";
import { oklch, type Tone } from "./press";

// The ink is the red-brown of Babylon's baked brick, and the blue of its night. The second colour
// is gold: the king's, which seals a law that altereth not (his crown, his signet, the seal), and in
// the den the light from above, which the seal could not shut out.
const GOLD = oklch(0.8, 0.16, 80);
const GLOW = oklch(0.86, 0.15, 84);

const TONES = {
  hall: { paper: oklch(0.93, 0.05, 80), ink: oklch(0.25, 0.07, 38), ember: GOLD, dusk: 0 },
  room: { paper: oklch(0.95, 0.04, 92), ink: oklch(0.27, 0.06, 42), ember: GOLD, dusk: 0 },
  dusk: { paper: oklch(0.87, 0.07, 55), ink: oklch(0.21, 0.07, 30), ember: GOLD, dusk: 0.3 },
  evening: { paper: oklch(0.87, 0.08, 52), ink: oklch(0.2, 0.07, 28), ember: GOLD, dusk: 0.28 },
  late: { paper: oklch(0.91, 0.07, 72), ink: oklch(0.23, 0.07, 36), ember: GOLD, dusk: 0.12 },
  night: { paper: oklch(0.74, 0.04, 268), ink: oklch(0.13, 0.045, 285), ember: GOLD, dusk: 0.55 },
  den: { paper: oklch(0.64, 0.045, 270), ink: oklch(0.1, 0.04, 285), ember: GLOW, dusk: 0.6 },
  morning: { paper: oklch(0.95, 0.07, 82), ink: oklch(0.25, 0.07, 40), ember: GOLD, dusk: 0.05 },
} satisfies Record<string, Tone>;

// The light from above in the den.
const SHAFT: Scene["rays"] = [0.61, 0.06, 0.07, 1];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // The kingdom, and Daniel first in it.
  {
    art: "01-kingdom",
    at: 0,
    tone: "hall",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.49, 0.55, 1.8],
    ],
  },
  {
    art: "02-daniel",
    at: [1, "of", -0.3],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.35, 0.55, 1.4],
    ],
  },
  {
    art: "02-daniel",
    at: [2],
    tone: "room",
    cam: [
      [0, 0.35, 0.55, 1.4],
      [1, 0.62, 0.38, 1.7],
    ],
  },
  {
    art: "01-kingdom",
    at: [2, "king", -0.5],
    tone: "hall",
    cam: [
      [0, 0.49, 0.5, 1.6],
      [1, 0.49, 0.56, 2.4],
    ],
  },
  // They sought occasion against him.
  {
    art: "03-sought",
    at: [3],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.35, 0.5, 1.4],
    ],
  },
  {
    art: "02-daniel",
    at: [3, "but", -0.3],
    tone: "room",
    cam: [
      [0, 0.55, 0.7, 1.8],
      [1, 0.32, 0.55, 1.3],
    ],
  },
  {
    art: "03-sought",
    at: [4],
    tone: "hall",
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.42, 0.42, 1.9],
    ],
  },
  {
    art: "04-law",
    at: [5, "except", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.35, 0.72, 1.4],
      [1, 0.72, 0.42, 1.8],
    ],
  },
  // The decree.
  {
    art: "05-assembled",
    at: [6],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.4],
    ],
  },
  {
    art: "05-assembled",
    at: [8],
    tone: "hall",
    cam: [
      [0, 0.5, 0.55, 1.4],
      [1, 0.5, 0.62, 2],
    ],
  },
  {
    art: "01-kingdom",
    at: [8, "save", -0.3],
    tone: "hall",
    cam: [
      [0, 0.49, 0.52, 2],
      [1, 0.49, 0.56, 2.6],
    ],
  },
  {
    art: "26-mouth",
    at: [8, "cast", -0.6],
    tone: "den",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.58, 0.54, 1.35],
    ],
  },
  {
    art: "05-assembled",
    at: [9],
    tone: "hall",
    cam: [
      [0, 0.5, 0.62, 2.1],
      [0.6, 0.5, 0.55, 1.4],
      [1, 0.5, 0.48, 1.9],
    ],
  },
  {
    art: "06-decree",
    at: [9, null, 0.4],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.53, 0.55, 1.9],
    ],
  },
  // His windows, open toward Jerusalem.
  {
    art: "04-law",
    at: [11],
    tone: "dusk",
    cam: [
      [0, 0.3, 0.7, 1.5],
      [1, 0.72, 0.42, 1.7],
    ],
  },
  {
    art: "07-windows",
    at: [11, "windows", -0.6],
    tone: "room",
    cam: [
      [0, 0.5, 0.55, 1],
      [0.55, 0.5, 0.5, 1.5],
      [1, 0.53, 0.36, 2.2],
    ],
  },
  {
    art: "08-found",
    at: [12],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.51, 0.45, 1.8],
    ],
  },
  {
    art: "09-accuse",
    at: [13],
    tone: "hall",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.45, 0.5, 1.3],
    ],
  },
  {
    art: "06-decree",
    at: [14],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.53, 0.56, 1.8],
    ],
  },
  {
    art: "09-accuse",
    at: [14, "that", -0.3],
    tone: "hall",
    cam: [
      [0, 0.32, 0.5, 1.5],
      [1, 0.5, 0.45, 2],
    ],
  },
  {
    art: "09-accuse",
    at: [15],
    tone: "hall",
    cam: [
      [0, 0.5, 0.45, 2],
      [1, 0.5, 0.44, 2.4],
    ],
  },
  {
    art: "06-decree",
    at: [16, "according", -0.3],
    tone: "hall",
    cam: [
      [0, 0.53, 0.56, 1.9],
      [1, 0.5, 0.5, 1.2],
    ],
  },
  {
    art: "09-accuse",
    at: [17],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1.2],
      [1, 0.3, 0.48, 1.7],
    ],
  },
  {
    art: "07-windows",
    at: [18, "but", -0.3],
    tone: "room",
    cam: [
      [0, 0.5, 0.55, 1.6],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  // The king labours to deliver him.
  {
    art: "10-laboured",
    at: [19],
    tone: "evening",
    cam: [
      [0, 0.75, 0.57, 1.9],
      [0.25, 0.73, 0.57, 1.8],
      [0.6, 0.33, 0.58, 1.4],
      [1, 0.52, 0.32, 1.9],
    ],
  },
  {
    art: "11-changed",
    at: [20],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.5, 0.5, 0.45, 1.5],
      [1, 0.49, 0.45, 2.3],
    ],
  },
  // The den.
  {
    art: "12-cast",
    at: [22],
    tone: "evening",
    cam: [
      [0, 0.4, 0.5, 1.2],
      [1, 0.68, 0.58, 1.7],
    ],
  },
  {
    art: "13-thygod",
    at: [22, "Now", -0.3],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.4, 0.45, 1.3],
    ],
  },
  {
    art: "13-thygod",
    at: [23],
    tone: "evening",
    cam: [
      [0, 0.4, 0.45, 1.3],
      [1, 0.63, 0.72, 2],
    ],
  },
  {
    art: "14-stone",
    at: [24],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.5, 1.4],
    ],
    cut: INKED,
  },
  {
    art: "15-seal",
    at: [24, "sealed", -0.8],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.5, 0.6, 0.66, 1.6],
      [1, 0.3, 0.42, 1.9],
    ],
  },
  // The night.
  {
    art: "16-fasting",
    at: [25],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.6, 0.75, 0.5, 1.6],
      [1, 0.72, 0.75, 1.7],
    ],
    spots: [[BURN, 0.63, 0.45, 0.06, 0.1, 0.015, 1.2]],
  },
  {
    art: "17-sleepless",
    at: [25, "sleep", -1.0],
    tone: "night",
    cam: [
      [0, 0.82, 0.33, 2],
      [1, 0.66, 0.7, 1.5],
    ],
  },
  {
    art: "18-night",
    at: [25, null, 1.5],
    tone: "den",
    cam: [
      [0, 0.6, 0.3, 1.6],
      [1, 0.55, 0.6, 1.1],
    ],
    rays: SHAFT,
  },
  // The morning.
  {
    art: "19-haste",
    at: [26],
    tone: "morning",
    cam: [
      [0, 0.38, 0.5, 1.2],
      [1, 0.72, 0.55, 1.6],
    ],
    cut: LIGHT,
  },
  {
    art: "20-cried",
    at: [27],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.62, 1.5],
    ],
  },
  {
    art: "20-cried",
    at: [28],
    tone: "morning",
    cam: [
      [0, 0.5, 0.62, 1.5],
      [1, 0.62, 0.66, 2],
    ],
  },
  {
    art: "21-answer",
    at: [29],
    tone: "den",
    cam: [
      [0, 0.6, 0.3, 1.6],
      [1, 0.5, 0.5, 1],
    ],
    rays: SHAFT,
  },
  {
    art: "18-night",
    at: [31],
    tone: "den",
    cam: [
      [0, 0.57, 0.6, 1.2],
      [1, 0.6, 0.3, 1.7],
    ],
    rays: SHAFT,
  },
  {
    art: "22-shut",
    at: [31, "shut", -0.4],
    tone: "den",
    cam: [
      [0, 0.55, 0.55, 1],
      [1, 0.5, 0.52, 1.4],
    ],
  },
  {
    art: "21-answer",
    at: [31, "forasmuch", -0.3],
    tone: "den",
    cam: [
      [0, 0.55, 0.6, 1.7],
      [0.5, 0.55, 0.55, 1.3],
      [1, 0.62, 0.17, 1.9],
    ],
    rays: SHAFT,
  },
  {
    art: "23-takenup",
    at: [32],
    tone: "morning",
    cam: [
      [0, 0.3, 0.5, 1.3],
      [1, 0.65, 0.62, 1.5],
    ],
  },
  {
    art: "24-nohurt",
    at: [32, "So", -0.3],
    tone: "morning",
    cam: [
      [0, 0.55, 0.5, 1.1],
      [1, 0.72, 0.5, 1.8],
    ],
  },
  {
    art: "25-accusers",
    at: [33],
    tone: "morning",
    cam: [
      [0, 0.4, 0.75, 1.6],
      [1, 0.68, 0.45, 1.7],
    ],
  },
  {
    art: "26-mouth",
    at: [33, "lions", -0.9],
    tone: "den",
    cam: [
      [0, 0.66, 0.58, 1.6],
      [1, 0.45, 0.5, 1],
    ],
  },
  // The king's decree to all people.
  {
    art: "27-wrote",
    at: [34],
    tone: "morning",
    cam: [
      [0, 0.3, 0.4, 1.4],
      [0.5, 0.6, 0.55, 1.4],
      [1, 0.75, 0.82, 1.9],
    ],
  },
  {
    art: "28-allpeople",
    at: [36],
    tone: "morning",
    cam: [
      [0, 0.45, 0.6, 1.6],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "28-allpeople",
    at: [36, "for", -0.3],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.62, 0.2, 1.8],
    ],
  },
  {
    art: "18-night",
    at: [37, "who", -0.3],
    tone: "den",
    cam: [
      [0, 0.57, 0.65, 1.5],
      [1, 0.5, 0.5, 1],
    ],
    rays: SHAFT,
  },
  {
    art: "29-prospered",
    at: [38],
    tone: "late",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.52, 0.42, 1.7],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  3: 2,
  4: 1,
  6: 2,
  9: 1,
  10: 1.6,
  11: 2.4,
  12: 1.6,
  13: 1.6,
  15: 1,
  17: 1,
  19: 2,
  20: 1.6,
  22: 2.2,
  24: 1.8,
  25: 2.2,
  26: 8,
  27: 1.4,
  28: 1,
  29: 2,
  31: 1,
  32: 2,
  33: 2,
  34: 2.4,
  36: 1.2,
  38: 2.4,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  hall: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.3],
    [[2, null, 0.4], 0.3],
    [[3], 0.15],
    [[5, "except", -0.3], 0],
    [[5, null, 0.6], 0],
    [[6], 0.3],
    [[8, "cast", -0.6], 0.3],
    [[8, "cast", 0], 0.05],
    [[9], 0.25],
    [[10, null, 0.4], 0.25],
    [[11], 0],
    [[12, null, 0.6], 0],
    [[13], 0.25],
    [[18, "but", -0.3], 0.25],
    [[18, "but", 0.4], 0],
    [[19, null, 0.6], 0],
    [[20], 0.2],
    [[21, null, 0.4], 0.2],
    [[22], 0],
  ],
  dusk: [
    [[5, "except", -0.3], 0],
    [[5, "except", 0.5], 0.4],
    [[5, null, 0.6], 0.4],
    [[6], 0],
    [[10, null, 0.6], 0],
    [[11], 0.4],
    [[12, null, 0.4], 0.3],
    [[13], 0],
    [[18, null, 0.6], 0],
    [[19], 0.35],
    [[19, null, 0.6], 0.35],
    [[20], 0],
    [[37, null, 0.8], 0],
    [[38], 0.4],
    [[38, null, 8], 0.4],
  ],
  unease: [
    [[2, null, 0.6], 0],
    [[3], 0.25],
    [[5, null, 0.4], 0.25],
    [[6], 0],
    [[11, null, 0.6], 0],
    [[12], 0.3],
    [[12, null, 0.4], 0.3],
    [[13], 0.15],
    [[18, null, 0.4], 0.15],
    [[19], 0],
    [[19, null, 0.6], 0],
    [[20], 0.35],
    [[23, null, 0.4], 0.3],
    [[24], 0],
  ],
  fire: [
    [[21, null, 0.6], 0],
    [[22], 0.25],
    [[24, "sealed", 0], 0.25],
    [[24, null, 0.6], 0],
  ],
  night: [
    [[23, null, 0.6], 0],
    [[24], 0.4],
    [[25, "sleep", -1], 0.4],
    [[25, null, 1.5], 0.2],
    [[25, null, 4], 0],
  ],
  deep: [
    [[8, "cast", -0.6], 0],
    [[8, "cast", 0], 0.3],
    [[8, null, 0.3], 0.3],
    [[9], 0],
    [[21, null, 0.6], 0],
    [[22], 0.3],
    [[23, null, 0.4], 0.3],
    [[24], 0.1],
    [[25, null, 1.5], 0.1],
    [[25, null, 2.6], 0.45],
    [[25, null, 6.5], 0.45],
    [[26], 0],
    [[28, null, 0.6], 0],
    [[29], 0.3],
    [[31, null, 0.4], 0.3],
    [[32], 0],
    [[33, "lions", -0.9], 0],
    [[33, "lions", 0], 0.4],
    [[33, null, 0.6], 0.4],
    [[34], 0],
    [[37, "who", -0.3], 0],
    [[37, "who", 0.5], 0.25],
    [[37, null, 0.6], 0.25],
    [[38], 0],
  ],
  green: [
    [[25, null, 6.5], 0],
    [[26], 0.3],
    [[28, null, 0.4], 0.3],
    [[29], 0],
    [[31, null, 0.6], 0],
    [[32], 0.3],
    [[33, "lions", -0.9], 0.25],
    [[33, "lions", 0], 0],
  ],
  road: [
    [[33, null, 0.8], 0],
    [[34], 0.25],
    [[37, "who", -0.3], 0.25],
    [[37, "who", 0.5], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["crowd", 2.6, 0.3, 0],
  ["steps", [1, "of", -0.2], 0.2, 0.2],
  ["crowd", [3], 0.2, -0.3],
  ["lyre-dark", [5, "except", -0.2], 0.3, 0],
  ["crowd", [6], 0.3, 0],
  ["gate", [8, "cast", -0.4], 0.3, 0],
  ["knock", [10, "signed", -0.1], 0.4, 0],
  ["steps", [11], 0.25, 0.1],
  ["light", [11, "prayed", -0.3], 0.3, 0],
  ["steps", [12], 0.3, -0.2],
  ["crowd", [13], 0.25, 0],
  ["lyre-dark", [19, "sore", -0.3], 0.3, 0],
  ["crowd", [20], 0.25, 0],
  ["steps", [22, "brought", -0.3], 0.3, -0.1],
  ["gate", [22, "cast", -0.3], 0.35, 0],
  ["shut", [24, "laid", -0.2], 0.5, 0],
  ["knock", [24, "sealed", 0.1], 0.4, 0],
  ["lyre-dark", [25, "passed", -0.3], 0.3, 0],
  ["light", [25, null, 2.2], 0.3, 0],
  ["haste", [26, "went", -0.3], 0.35, 0],
  ["light", [29], 0.3, 0],
  ["lyre-day", [31, "shut", -0.3], 0.4, 0],
  ["creak", [32, "taken", -0.3], 0.3, 0],
  ["crowd", [32], 0.25, 0],
  ["steps", [33], 0.3, 0.2],
  ["gate", [33, "lions", -0.6], 0.35, 0],
  ["horn", [34, "wrote", -0.3], 0.35, 0],
  ["lyre-day", [36, "for", -0.3], 0.4, 0],
  ["stars", [37, "signs", -0.3], 0.3, 0],
  ["lyre-end", [38, null, 0.8], 0.9, 0],
];

export const DANIEL_6: Story = {
  folder: "daniel-6",
  cover: "18-night",
  lines,
  tones: TONES,
  god: TONES.morning,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
