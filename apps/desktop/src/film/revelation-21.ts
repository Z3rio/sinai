// Revelation 21 in pictures and sounds, on the words of the King James Version: the new heaven and
// the new earth, the holy city coming down, its wall, its gates and its light. God is not shown and
// nobody sits on the throne: only light. The angel is a shape of light. The river and the garden of
// Genesis 2 come again where the water of life is promised.

import { type At, LIGHT, type Scene, type Single, type Story } from "./film";
import { oklch, type Tone } from "./press";
import lines from "./revelation-21.json";

// The ink is the deep wine-red of Revelation. The second colour is gold: the city, its glory, and
// the light that needs no sun.
const GOLD = oklch(0.82, 0.16, 82);

const TONES = {
  vision: { paper: oklch(0.94, 0.045, 80), ink: oklch(0.24, 0.07, 352), ember: GOLD, dusk: 0 },
  old: { paper: oklch(0.8, 0.03, 300), ink: oklch(0.16, 0.05, 340), ember: GOLD, dusk: 0.4 },
  light: { paper: oklch(0.975, 0.06, 90), ink: oklch(0.24, 0.07, 352), ember: GOLD, dusk: 0 },
  // The green of Genesis 2, for what comes again.
  garden: { paper: oklch(0.94, 0.05, 100), ink: oklch(0.25, 0.055, 158), ember: GOLD, dusk: 0 },
  lake: { paper: oklch(0.55, 0.05, 30), ink: oklch(0.08, 0.04, 20), ember: GOLD, dusk: 0.7 },
  mountain: { paper: oklch(0.9, 0.04, 300), ink: oklch(0.22, 0.07, 350), ember: GOLD, dusk: 0.1 },
  city: { paper: oklch(0.96, 0.08, 88), ink: oklch(0.25, 0.07, 352), ember: GOLD, dusk: 0 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // A new heaven and a new earth.
  {
    art: "02-newearth",
    at: 0,
    tone: "vision",
    cam: [
      [0, 0.3, 0.55, 1.4],
      [1, 0.55, 0.5, 1],
    ],
  },
  {
    art: "01-passed",
    at: [0, "for", -0.3],
    tone: "old",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.35, 0.45, 1.4],
    ],
  },
  {
    art: "03-city",
    at: [1],
    tone: "vision",
    cam: [
      [0, 0.35, 0.62, 1.4],
      [1, 0.58, 0.4, 1.3],
    ],
    cut: LIGHT,
  },
  {
    art: "03-city",
    at: [2],
    tone: "vision",
    cam: [
      [0, 0.58, 0.4, 1.3],
      [1, 0.6, 0.36, 1.9],
    ],
  },
  {
    art: "05-nomore",
    at: [4],
    tone: "vision",
    cam: [
      [0, 0.35, 0.5, 1.3],
      [1, 0.65, 0.5, 1.3],
    ],
  },
  {
    art: "01-passed",
    at: [4, "for", -0.3],
    tone: "old",
    cam: [
      [0, 0.35, 0.45, 1.4],
      [1, 0.2, 0.4, 1.8],
    ],
  },
  // He that sat upon the throne.
  {
    art: "06-throne",
    at: [5],
    tone: "vision",
    cam: [
      [0, 0.5, 0.7, 1.2],
      [1, 0.5, 0.35, 1.5],
    ],
  },
  {
    art: "07-write",
    at: [7],
    tone: "vision",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.35, 0.65, 1.5],
    ],
  },
  {
    art: "06-throne",
    at: [9],
    tone: "vision",
    cam: [
      [0, 0.5, 0.35, 1.5],
      [1, 0.5, 0.28, 1.9],
    ],
  },
  {
    art: "08-fountain",
    at: [10, "give", -0.6],
    tone: "garden",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.3, 0.6, 1.5],
    ],
    told: true,
  },
  {
    art: "genesis-2/06-river",
    at: [10, "water", -0.3],
    tone: "garden",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  {
    art: "genesis-2/04-garden",
    at: [11],
    tone: "garden",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.45, 1.4],
    ],
    told: true,
  },
  {
    art: "09-lake",
    at: [12],
    tone: "lake",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.58, 0.45, 1.4],
    ],
    told: true,
  },
  // The great and high mountain.
  {
    art: "10-mountain",
    at: [13],
    tone: "mountain",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.27, 0.42, 1.5],
    ],
  },
  {
    art: "10-mountain",
    at: [15],
    tone: "mountain",
    cam: [
      [0, 0.27, 0.42, 1.5],
      [1, 0.65, 0.5, 1.3],
    ],
  },
  {
    art: "11-descending",
    at: [15, "shewed", -0.4],
    tone: "city",
    cam: [
      [0, 0.5, 0.7, 1.1],
      [1, 0.5, 0.42, 1.3],
    ],
  },
  {
    art: "11-descending",
    at: [16],
    tone: "city",
    cam: [
      [0, 0.5, 0.42, 1.3],
      [1, 0.5, 0.38, 1.8],
    ],
  },
  // The wall, the gates and the foundations.
  {
    art: "12-wall",
    at: [17],
    tone: "city",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.25, 0.65, 1.5],
    ],
  },
  {
    art: "12-wall",
    at: [18],
    tone: "city",
    cam: [
      [0, 0.25, 0.68, 1.6],
      [1, 0.75, 0.68, 1.6],
    ],
  },
  {
    art: "13-foundations",
    at: [19],
    tone: "city",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.45, 0.6, 1.4],
    ],
  },
  {
    art: "10-mountain",
    at: [20],
    tone: "mountain",
    cam: [
      [0, 0.32, 0.45, 1.4],
      [1, 0.22, 0.36, 1.8],
    ],
  },
  {
    art: "15-foursquare",
    at: [21],
    tone: "city",
    cam: [
      [0, 0.5, 0.55, 1.5],
      [0.6, 0.5, 0.5, 1],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  {
    art: "12-wall",
    at: [22],
    tone: "city",
    cam: [
      [0, 0.75, 0.68, 1.6],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "11-descending",
    at: [23],
    tone: "city",
    cam: [
      [0, 0.5, 0.38, 1.8],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  {
    art: "13-foundations",
    at: [24],
    tone: "city",
    cam: [
      [0, 0.45, 0.85, 1.8],
      [0.5, 0.45, 0.55, 1.8],
      [1, 0.45, 0.25, 1.8],
    ],
  },
  // No temple, and no night.
  {
    art: "16-pearl",
    at: [26],
    tone: "city",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.5],
    ],
  },
  {
    art: "17-street",
    at: [26, "street", -0.5],
    tone: "city",
    cam: [
      [0, 0.5, 0.65, 1.4],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  {
    art: "18-lamb",
    at: [27],
    tone: "city",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.7, 1.7],
    ],
  },
  {
    art: "15-foursquare",
    at: [28, "for", -0.3],
    tone: "city",
    cam: [
      [0, 0.5, 0.4, 1.4],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "19-nations",
    at: [29],
    tone: "city",
    cam: [
      [0, 0.5, 0.75, 1.4],
      [1, 0.5, 0.5, 1.3],
    ],
  },
  {
    art: "16-pearl",
    at: [30],
    tone: "city",
    cam: [
      [0, 0.5, 0.55, 1.5],
      [1, 0.5, 0.62, 2],
    ],
  },
  {
    art: "19-nations",
    at: [31],
    tone: "city",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.52, 0.42, 1.8],
    ],
  },
  {
    art: "12-wall",
    at: [32],
    tone: "city",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.65, 1.4],
    ],
  },
  {
    art: "20-book",
    at: [32, "but", -0.3],
    tone: "city",
    cam: [
      [0, 0.6, 0.45, 1.4],
      [1, 0.5, 0.55, 1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 2,
  2: 1.8,
  3: 1,
  4: 1.6,
  5: 2.4,
  6: 1.2,
  7: 1.6,
  9: 1.6,
  10: 1,
  11: 1.4,
  12: 1.8,
  13: 2.6,
  14: 1,
  15: 1.6,
  16: 1.2,
  17: 1.6,
  19: 1.4,
  20: 1.6,
  21: 1.4,
  23: 1.6,
  24: 1.6,
  26: 1.8,
  27: 2.2,
  28: 1.4,
  29: 1.8,
  30: 1.4,
  32: 2,
};

const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  green: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.3],
    [[0, "for", -0.3], 0.3],
    [[0, "for", 0.4], 0.05],
    [[1], 0.25],
    [[4, null, 0.4], 0.25],
    [[5], 0],
  ],
  garden: [
    [[10, "give", -0.6], 0],
    [[10, "give", 0.3], 0.35],
    [[11, null, 0.4], 0.35],
    [[12], 0],
    [[15, "shewed", -0.4], 0],
    [[16], 0.15],
    [[32, null, 10], 0.15],
  ],
  river: [
    [[10, "water", -0.3], 0],
    [[10, "water", 0.4], 0.3],
    [[11], 0.15],
    [[11, null, 0.4], 0],
    [[26, "street", -0.5], 0],
    [[26, "street", 0.3], 0.25],
    [[26, null, 0.6], 0.25],
    [[27], 0],
  ],
  deep: [
    [[11, null, 0.6], 0],
    [[12], 0.4],
    [[12, null, 0.6], 0.4],
    [[13], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["light", [0, "new", -0.2], 0.3, 0],
  ["gust", [0, "for", -0.2], 0.3, 0],
  ["choir", [1, "coming", -0.3], 0.35, 0],
  ["horn", [2, "great", -0.3], 0.3, 0],
  ["stars", [4, "wipe", -0.2], 0.3, 0],
  ["light", [6], 0.35, 0],
  ["grow", [6, "new", -0.1], 0.3, 0],
  ["light", [10], 0.3, 0],
  ["thunder-far", [12, "lake", -0.3], 0.3, 0],
  ["light", [14], 0.3, 0],
  ["gust", [15, "carried", -0.2], 0.3, 0],
  ["choir", [15, "shewed", -0.2], 0.4, 0],
  ["stars", [16, "light", -0.3], 0.3, 0],
  ["lyre-day", [17], 0.35, 0],
  ["pluck", [20, "golden", -0.2], 0.3, 0],
  ["stars", [23, "pure", -0.3], 0.25, 0],
  ["stars", [24, "precious", -0.2], 0.25, 0],
  ["stars", [25, "amethyst", -0.3], 0.25, 0],
  ["light", [26, "pearls", -0.3], 0.3, 0],
  ["lyre-day", [27, "for", -0.3], 0.4, 0],
  ["choir", [28, "for", -0.3], 0.35, 0],
  ["steps", [29, "walk", -0.3], 0.3, 0],
  ["crowd", [29, "kings", -0.2], 0.2, 0],
  ["light", [30, "for", -0.3], 0.3, 0],
  ["lyre-end", [32, null, 0.8], 0.9, 0],
];

export const REVELATION_21: Story = {
  folder: "revelation-21",
  cover: "11-descending",
  lines,
  tones: TONES,
  god: TONES.light,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
