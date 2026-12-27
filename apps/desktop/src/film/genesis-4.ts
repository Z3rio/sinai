// Genesis 4 in pictures and sounds, on the words of the King James Version: the two brothers and
// their two altars, the field, the question and the mark, the city in the land of Nod and the
// first makers of tents, music and iron, and Seth. The killing is not shown: the field stands
// empty with a staff dropped in it, and one man walks away.

import type { At, Scene, Single, Story } from "./film";
import lines from "./genesis-4.json";
import { oklch, type Tone } from "./press";

// The ink is the green of Genesis 3, a shade drier. The second colour is red, and only ever
// fire: the flame of the offering that is accepted, the forge, and the mark set on Cain.
const FIRE = oklch(0.58, 0.19, 30);

const TONES = {
  day: { paper: oklch(0.94, 0.04, 98), ink: oklch(0.25, 0.055, 155), ember: FIRE, dusk: 0 },
  shade: { paper: oklch(0.87, 0.06, 115), ink: oklch(0.2, 0.05, 160), ember: FIRE, dusk: 0.3 },
  // The field under a heavy sky.
  heavy: { paper: oklch(0.83, 0.05, 105), ink: oklch(0.18, 0.045, 168), ember: FIRE, dusk: 0.45 },
  god: {
    paper: oklch(0.965, 0.045, 98),
    ink: oklch(0.27, 0.085, 156),
    ember: oklch(0.62, 0.2, 36),
    dusk: 0.1,
  },
  // The ground that yields nothing.
  waste: { paper: oklch(0.87, 0.045, 80), ink: oklch(0.21, 0.03, 85), ember: FIRE, dusk: 0.3 },
  // East of Eden, towards the rising sun.
  east: { paper: oklch(0.91, 0.06, 75), ink: oklch(0.22, 0.035, 110), ember: FIRE, dusk: 0.12 },
  evening: {
    paper: oklch(0.8, 0.06, 80),
    ink: oklch(0.18, 0.04, 170),
    ember: oklch(0.6, 0.2, 35),
    dusk: 0.6,
  },
  morning: {
    paper: oklch(0.955, 0.05, 96),
    ink: oklch(0.25, 0.055, 156),
    ember: oklch(0.6, 0.2, 34),
    dusk: 0,
  },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Outside the garden: the two brothers.
  {
    art: "01-born",
    at: 0,
    tone: "day",
    cam: [
      [0, 0.6, 0.45, 1],
      [0.7, 0.45, 0.52, 1.4],
      [1, 0.43, 0.55, 1.6],
    ],
  },
  {
    art: "02-brothers",
    at: [2],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.5, 0.28, 0.5, 1.5],
      [1, 0.72, 0.55, 1.5],
    ],
  },
  // The two offerings.
  {
    art: "03-fruit",
    at: [3],
    tone: "day",
    cam: [
      [0, 0.3, 0.5, 1.3],
      [1, 0.68, 0.55, 1.5],
    ],
  },
  {
    art: "04-firstlings",
    at: [4],
    tone: "day",
    cam: [
      [0, 0.2, 0.55, 1.4],
      [1, 0.5, 0.6, 1.3],
    ],
  },
  {
    art: "05-respect",
    at: [4, "LORD", -0.6],
    tone: "morning",
    cam: [
      [0, 0.32, 0.66, 1.7],
      [1, 0.33, 0.3, 1.5],
    ],
  },
  {
    art: "05-respect",
    at: [5],
    tone: "shade",
    cam: [
      [0, 0.4, 0.5, 1.3],
      [1, 0.72, 0.68, 1.7],
    ],
  },
  {
    art: "06-fell",
    at: [5, "And", -0.2],
    tone: "shade",
    cam: [
      [0, 0.46, 0.56, 1.25],
      [1, 0.36, 0.5, 1.7],
    ],
  },
  // Sin lieth at the door.
  {
    art: "07-why",
    at: [6],
    tone: "day",
    cam: [
      [0, 0.5, 0.62, 1.6],
      [1, 0.52, 0.4, 1.1],
    ],
  },
  {
    art: "07-why",
    at: [8],
    tone: "day",
    cam: [
      [0, 0.52, 0.4, 1.1],
      [1, 0.55, 0.2, 1.5],
    ],
  },
  {
    art: "08-door",
    at: [8, "and", -0.2],
    tone: "shade",
    cam: [
      [0, 0.74, 0.5, 1.3],
      [0.45, 0.46, 0.72, 1.7],
      [1, 0.42, 0.74, 2],
    ],
  },
  // The field.
  {
    art: "09-talked",
    at: [9],
    tone: "heavy",
    cam: [
      [0, 0.5, 0.55, 1.2],
      [1, 0.48, 0.52, 1.6],
    ],
  },
  {
    art: "10-field",
    at: [9, "rose", -0.5],
    tone: "heavy",
    cam: [
      [0, 0.52, 0.42, 1.9],
      [0.5, 0.5, 0.5, 1.3],
      [1, 0.3, 0.8, 1.5],
    ],
  },
  {
    art: "11-where",
    at: [10],
    tone: "heavy",
    cam: [
      [0, 0.6, 0.5, 1],
      [0.5, 0.36, 0.5, 1.5],
      [1, 0.33, 0.45, 1.9],
    ],
  },
  {
    art: "10-field",
    at: [14],
    tone: "heavy",
    cam: [
      [0, 0.3, 0.8, 1.5],
      [1, 0.4, 0.62, 1.2],
    ],
  },
  {
    art: "12-crieth",
    at: [15, "the", -0.2],
    tone: "heavy",
    cam: [
      [0, 0.75, 0.3, 1.5],
      [0.45, 0.42, 0.6, 1.3],
      [1, 0.35, 0.66, 1.6],
    ],
  },
  // A fugitive and a vagabond.
  {
    art: "13-cursed",
    at: [17],
    tone: "waste",
    cam: [
      [0, 0.75, 0.75, 1.7],
      [0.5, 0.5, 0.55, 1.2],
      [1, 0.45, 0.45, 1.5],
    ],
  },
  {
    art: "14-greater",
    at: [18],
    tone: "waste",
    cam: [
      [0, 0.5, 0.76, 2],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "13-cursed",
    at: [20],
    tone: "waste",
    cam: [
      [0, 0.45, 0.42, 1.7],
      [1, 0.45, 0.5, 1.3],
    ],
  },
  {
    art: "14-greater",
    at: [20, "thy", -0.6],
    tone: "waste",
    cam: [
      [0, 0.7, 0.2, 1.6],
      [1, 0.5, 0.7, 1.5],
    ],
  },
  {
    art: "13-cursed",
    at: [20, "fugitive", -0.6],
    tone: "waste",
    cam: [
      [0, 0.15, 0.35, 1.6],
      [1, 0.45, 0.5, 1.1],
    ],
  },
  // The mark.
  {
    art: "14-greater",
    at: [21],
    tone: "waste",
    cam: [
      [0, 0.5, 0.7, 1.5],
      [1, 0.7, 0.25, 1.4],
    ],
  },
  {
    art: "15-mark",
    at: [23],
    tone: "waste",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.56, 0.48, 1.7],
    ],
  },
  // East of Eden.
  {
    art: "16-nod",
    at: [24],
    tone: "east",
    cam: [
      [0, 0.15, 0.45, 1.6],
      [1, 0.68, 0.6, 1.3],
    ],
  },
  {
    art: "17-city",
    at: [25],
    tone: "east",
    cam: [
      [0, 0.52, 0.7, 1.6],
      [0.5, 0.6, 0.62, 1.3],
      [1, 0.3, 0.52, 1.6],
    ],
  },
  {
    art: "18-begat",
    at: [26],
    tone: "east",
    cam: [
      [0, 0.2, 0.55, 1.6],
      [1, 0.8, 0.6, 1.8],
    ],
  },
  // The sons of Lamech.
  {
    art: "22-lamech",
    at: [27],
    tone: "east",
    cam: [
      [0, 0.35, 0.5, 1.3],
      [1, 0.8, 0.68, 1.7],
    ],
  },
  {
    art: "19-tents",
    at: [28],
    tone: "east",
    cam: [
      [0, 0.25, 0.5, 1.3],
      [0.5, 0.8, 0.45, 1.5],
      [1, 0.6, 0.62, 1.5],
    ],
  },
  {
    art: "20-harp",
    at: [29],
    tone: "evening",
    cam: [
      [0, 0.6, 0.5, 1.1],
      [1, 0.42, 0.5, 1.6],
    ],
  },
  {
    art: "21-forge",
    at: [30],
    tone: "evening",
    cam: [
      [0, 0.9, 0.5, 1.6],
      [0.5, 0.52, 0.35, 1.3],
      [1, 0.75, 0.28, 1.7],
    ],
  },
  {
    art: "22-lamech",
    at: [31],
    tone: "evening",
    cam: [
      [0, 0.8, 0.68, 1.6],
      [1, 0.4, 0.4, 1.2],
    ],
  },
  {
    art: "22-lamech",
    at: [32, "for", -0.3],
    tone: "evening",
    cam: [
      [0, 0.45, 0.66, 1.8],
      [1, 0.45, 0.68, 2.2],
    ],
  },
  {
    art: "15-mark",
    at: [33],
    tone: "evening",
    cam: [
      [0, 0.56, 0.48, 1.7],
      [1, 0.5, 0.5, 1.3],
    ],
  },
  {
    art: "22-lamech",
    at: [33, "truly", -0.3],
    tone: "evening",
    cam: [
      [0, 0.5, 0.25, 1.5],
      [1, 0.6, 0.15, 1.8],
    ],
  },
  // Another seed.
  {
    art: "23-seth",
    at: [34],
    tone: "morning",
    cam: [
      [0, 0.3, 0.6, 1.3],
      [1, 0.5, 0.3, 1.5],
    ],
  },
  {
    art: "23-seth",
    at: [35],
    tone: "morning",
    cam: [
      [0, 0.5, 0.3, 1.5],
      [0.3, 0.52, 0.3, 1.6],
      [0.8, 0.8, 0.64, 2],
      [1, 0.8, 0.64, 2.1],
    ],
  },
  {
    art: "23-seth",
    at: [36],
    tone: "morning",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.3, 0.55, 1.3],
    ],
  },
  {
    art: "24-call",
    at: [36, "then", -0.4],
    tone: "morning",
    cam: [
      [0, 0.5, 0.6, 1],
      [1, 0.5, 0.42, 1.5],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  2: 1.6,
  3: 2,
  4: 1.4,
  5: 1.4,
  6: 2,
  8: 1,
  9: 2.4,
  10: 2.8,
  14: 1,
  16: 1.2,
  17: 1.2,
  18: 2,
  20: 1,
  21: 1.8,
  23: 1.6,
  24: 2,
  25: 2.4,
  26: 1.8,
  27: 2,
  28: 1.6,
  29: 1.6,
  30: 1.6,
  31: 2,
  33: 1,
  34: 2.6,
  35: 1,
  36: 1.8,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  green: [
    [0, 0.6],
    [5, 0.6],
    [[0], 0.35],
    [[2, null, 0.3], 0.35],
    [[3], 0.3],
    [[4, null, 0.3], 0.3],
    [[5], 0.15],
    [[5, null, 0.3], 0.1],
    [[6], 0],
    [[33, null, 0.3], 0],
    [[34], 0.35],
    [[36, null, 10], 0.3],
  ],
  fold: [
    [[1, null, 0.3], 0],
    [[2], 0.3],
    [[2, null, 0.3], 0.3],
    [[3], 0],
    [[3, null, 0.3], 0],
    [[4], 0.3],
    [[4, "LORD", 0], 0.1],
    [[5], 0],
  ],
  fire: [
    [[4, "LORD", -0.6], 0],
    [[4, "LORD", 0.3], 0.35],
    [[5], 0.2],
    [[5, "And", 0], 0],
    [[28, null, 0.3], 0],
    [[29], 0.3],
    [[30], 0.45],
    [[30, null, 0.3], 0.4],
    [[31], 0.15],
    [[33, null, 0.3], 0.15],
    [[34], 0],
    [[36, "then", -0.4], 0],
    [[36, "then", 0.5], 0.35],
    [[36, null, 9], 0.3],
  ],
  unease: [
    [[5], 0],
    [[5, "And", 0], 0.3],
    [[5, null, 0.3], 0.35],
    [[6], 0.1],
    [[8, "and", -0.2], 0.1],
    [[8, "sin", 0], 0.4],
    [[8, null, 0.3], 0.4],
    [[9], 0.3],
    [[9, "rose", 0], 0.5],
    [[9, null, 1.5], 0.4],
    [[10], 0.15],
    [[13, null, 0.3], 0.2],
    [[15, "the", 0], 0.35],
    [[17, null, 0.3], 0.3],
    [[18], 0.15],
    [[20, null, 0.3], 0.2],
    [[21], 0],
    [[31], 0],
    [[32, "for", 0], 0.3],
    [[33, null, 0.3], 0.3],
    [[34], 0],
  ],
  dry: [
    [[8, null, 0.6], 0],
    [[9], 0.3],
    [[12], 0.3],
    [[17], 0.4],
    [[24], 0.4],
    [[26, null, 0.3], 0.3],
    [[27], 0.15],
    [[28], 0.25],
    [[28, null, 0.3], 0.25],
    [[29], 0],
  ],
  dusk: [
    [[28, null, 0.6], 0],
    [[29], 0.35],
    [[33, null, 0.3], 0.3],
    [[34], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["cradle", [0, "bare", -0.2], 0.3, -0.1],
  ["herd", [2, "keeper", -0.2], 0.3, -0.3],
  ["hoe1", [2, "tiller", -0.2], 0.35, 0.3],
  ["hoe2", [2, "tiller", 0.5], 0.3, 0.3],
  ["light", [4, "LORD", -0.3], 0.35, 0],
  ["lyre-dark", [5, "And", 0], 0.3, 0],
  ["gust", [6], 0.3, 0],
  ["breath", [8, "sin", -0.2], 0.4, -0.2],
  ["lyre-dark", [8, "And", -0.2], 0.3, 0],
  ["steps", [9], 0.3, 0],
  ["gust", [9, "rose", -0.3], 0.4, 0],
  ["thunder-far", [9, "slew", 0.2], 0.45, 0],
  ["caw", [9, null, 0.8], 0.3, 0.3],
  ["gust", [10], 0.3, 0],
  ["lyre-dark", [15, "the", 0], 0.3, 0],
  ["thunder", [16, "cursed", -0.4], 0.45, 0],
  ["hoe3", [17, "tillest", 0], 0.3, 0.2],
  ["gust", [17, "fugitive", -0.3], 0.3, 0],
  ["light", [22], 0.3, 0],
  ["light", [23, "mark", -0.3], 0.4, 0],
  ["steps", [24, "went", -0.2], 0.35, 0.2],
  ["knock", [25, "builded", 0], 0.3, -0.2],
  ["knock", [25, "builded", 0.7], 0.25, -0.2],
  ["steps", [26], 0.25, -0.2],
  ["herd", [28, "cattle", -0.3], 0.3, 0.2],
  ["lyre-day", [29, "harp", -0.3], 0.4, -0.1],
  ["pipe", [29, "organ", -0.2], 0.35, -0.3],
  ["knock", [30, "artificer", 0], 0.4, 0],
  ["knock", [30, "artificer", 0.8], 0.35, 0],
  ["sword", [30, "iron", 0], 0.3, 0.3],
  ["lyre-dark", [32, "for", -0.2], 0.3, 0],
  ["sword", [32, "slain", -0.2], 0.35, 0],
  ["thunder-far", [33, "seventy", 0], 0.3, 0],
  ["lyre-day", [34], 0.3, 0],
  ["cradle", [34, "bare", -0.2], 0.3, 0],
  ["light", [36, "then", -0.3], 0.4, 0],
  ["choir", [36, "call", 0], 0.3, 0],
  ["lyre-end", [36, null, 0.8], 0.9, 0],
];

export const GENESIS_4: Story = {
  folder: "genesis-4",
  cover: "05-respect",
  lines,
  tones: TONES,
  god: TONES.god,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
