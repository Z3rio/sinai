// Genesis 45 in pictures and sounds, on the words of the King James Version: the ruler of Egypt
// sends every man out and makes himself known to his brothers, tells them it was God who sent him
// before them, falls on Benjamin's neck, and sends wagons for his father; and Jacob hears that
// his son is yet alive. Joseph is seen only from behind, the brothers as dark shapes.

import type { At, Scene, Single, Story } from "./film";
import lines from "./genesis-45.json";
import { oklch, type Tone } from "./press";

// The second colour is red, and only ever Joseph's: the ruler's broad collar, as his coat was in
// Genesis 37.
const COAT = oklch(0.57, 0.2, 27);

const TONES = {
  hall: { paper: oklch(0.92, 0.055, 85), ink: oklch(0.23, 0.045, 120), ember: COAT, dusk: 0.15 },
  // What is remembered: the caravan.
  memory: { paper: oklch(0.85, 0.05, 70), ink: oklch(0.2, 0.035, 160), ember: COAT, dusk: 0.4 },
  famine: { paper: oklch(0.9, 0.035, 80), ink: oklch(0.24, 0.03, 90), ember: COAT, dusk: 0.2 },
  egypt: { paper: oklch(0.94, 0.06, 90), ink: oklch(0.24, 0.05, 140), ember: COAT, dusk: 0 },
  road: { paper: oklch(0.93, 0.05, 95), ink: oklch(0.24, 0.05, 150), ember: COAT, dusk: 0 },
  canaan: { paper: oklch(0.935, 0.045, 100), ink: oklch(0.24, 0.055, 150), ember: COAT, dusk: 0 },
  evening: { paper: oklch(0.86, 0.07, 68), ink: oklch(0.2, 0.04, 150), ember: COAT, dusk: 0.3 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Every man goes out.
  {
    art: "01-refrain",
    at: 0,
    tone: "hall",
    cam: [
      [0, 0.65, 0.55, 1.4],
      [0.5, 0.5, 0.5, 1.15],
      [1, 0.28, 0.45, 1.45],
    ],
  },
  {
    art: "02-goout",
    at: [1],
    tone: "hall",
    cam: [
      [0, 0.35, 0.45, 1.25],
      [1, 0.68, 0.45, 1.6],
    ],
  },
  {
    art: "03-alone",
    at: [2],
    tone: "hall",
    cam: [
      [0, 0.62, 0.48, 1.7],
      [1, 0.45, 0.5, 1.05],
    ],
  },
  {
    art: "04-heard",
    at: [3],
    tone: "hall",
    cam: [
      [0, 0.3, 0.5, 1.2],
      [1, 0.65, 0.55, 1.5],
    ],
  },
  // I am Joseph.
  {
    art: "05-iamjoseph",
    at: [4],
    tone: "hall",
    cam: [
      [0, 0.42, 0.5, 1.1],
      [1, 0.62, 0.42, 1.7],
    ],
  },
  {
    art: "06-troubled",
    at: [6],
    tone: "hall",
    cam: [
      [0, 0.5, 0.65, 1.4],
      [1, 0.5, 0.35, 1.6],
    ],
  },
  {
    art: "07-comenear",
    at: [7],
    tone: "hall",
    cam: [
      [0, 0.3, 0.45, 1.4],
      [1, 0.62, 0.52, 1.4],
    ],
  },
  {
    art: "07-comenear",
    at: [9],
    tone: "hall",
    cam: [
      [0, 0.66, 0.55, 1.3],
      [1, 0.68, 0.55, 1.8],
    ],
  },
  {
    art: "08-sold",
    at: [10, "whom", -0.3],
    tone: "memory",
    cam: [
      [0, 0.75, 0.5, 1.6],
      [1, 0.5, 0.35, 1.2],
    ],
  },
  {
    art: "07-comenear",
    at: [11, "for", -0.3],
    tone: "hall",
    cam: [
      [0, 0.62, 0.52, 1.6],
      [1, 0.32, 0.42, 1.5],
    ],
  },
  // God sent me before you.
  {
    art: "09-famine",
    at: [12],
    tone: "famine",
    cam: [
      [0, 0.3, 0.45, 1.5],
      [1, 0.72, 0.55, 1.4],
    ],
  },
  {
    art: "10-preserve",
    at: [13],
    tone: "egypt",
    cam: [
      [0, 0.72, 0.5, 1.5],
      [1, 0.25, 0.5, 1.3],
    ],
  },
  {
    art: "11-lord",
    at: [14],
    tone: "egypt",
    cam: [
      [0, 0.4, 0.45, 1.6],
      [1, 0.45, 0.45, 1.2],
    ],
  },
  {
    art: "11-lord",
    at: [14, "lord", -0.4],
    tone: "egypt",
    cam: [
      [0, 0.55, 0.5, 1.2],
      [1, 0.75, 0.5, 1.6],
    ],
  },
  {
    art: "12-haste",
    at: [15],
    tone: "hall",
    cam: [
      [0, 0.3, 0.5, 1.4],
      [1, 0.58, 0.4, 1.6],
    ],
  },
  {
    art: "13-goshen",
    at: [16],
    tone: "egypt",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.25, 0.45, 1.5],
    ],
  },
  {
    art: "13-goshen",
    at: [16, "thy", -0.3],
    tone: "egypt",
    cam: [
      [0, 0.42, 0.58, 1.7],
      [0.5, 0.3, 0.65, 1.6],
      [1, 0.62, 0.5, 1.6],
    ],
  },
  {
    art: "10-preserve",
    at: [17],
    tone: "egypt",
    cam: [
      [0, 0.25, 0.5, 1.4],
      [1, 0.55, 0.5, 1.3],
    ],
  },
  {
    art: "09-famine",
    at: [17, "for", -0.2],
    tone: "famine",
    cam: [
      [0, 0.75, 0.5, 1.5],
      [1, 0.45, 0.5, 1.15],
    ],
  },
  {
    art: "05-iamjoseph",
    at: [18],
    tone: "hall",
    cam: [
      [0, 0.6, 0.42, 1.6],
      [1, 0.42, 0.45, 1.25],
    ],
  },
  {
    art: "11-lord",
    at: [19],
    tone: "egypt",
    cam: [
      [0, 0.78, 0.5, 1.6],
      [1, 0.45, 0.45, 1.15],
    ],
  },
  {
    art: "12-haste",
    at: [19, "haste", -0.5],
    tone: "hall",
    cam: [
      [0, 0.6, 0.45, 1.7],
      [1, 0.45, 0.5, 1.15],
    ],
  },
  // Benjamin.
  {
    art: "14-benjamin",
    at: [20],
    tone: "hall",
    cam: [
      [0, 0.5, 0.44, 1.1],
      [1, 0.52, 0.35, 1.6],
    ],
  },
  {
    art: "15-kissed",
    at: [21],
    tone: "hall",
    cam: [
      [0, 0.5, 0.45, 1.6],
      [1, 0.5, 0.5, 1.05],
    ],
  },
  // Pharaoh.
  {
    art: "04-heard",
    at: [22],
    tone: "hall",
    cam: [
      [0, 0.65, 0.55, 1.5],
      [1, 0.45, 0.5, 1.15],
    ],
  },
  {
    art: "16-pharaoh",
    at: [22, "and", -0.3],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.45, 0.4, 1.6],
    ],
  },
  {
    art: "16-pharaoh",
    at: [24],
    tone: "hall",
    cam: [
      [0, 0.45, 0.38, 1.9],
      [1, 0.5, 0.45, 1.4],
    ],
  },
  {
    art: "16-pharaoh",
    at: [25],
    tone: "hall",
    cam: [
      [0, 0.62, 0.65, 1.5],
      [1, 0.47, 0.4, 1.7],
    ],
  },
  {
    art: "17-wagons",
    at: [26, "take", -0.3],
    tone: "road",
    cam: [
      [0, 0.3, 0.5, 1.4],
      [1, 0.65, 0.58, 1.6],
    ],
  },
  {
    art: "16-pharaoh",
    at: [27],
    tone: "hall",
    cam: [
      [0, 0.46, 0.4, 1.8],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  // Wagons for his father.
  {
    art: "17-wagons",
    at: [28],
    tone: "road",
    cam: [
      [0, 0.68, 0.58, 1.6],
      [1, 0.45, 0.5, 1.05],
    ],
  },
  {
    art: "18-raiment",
    at: [29],
    tone: "hall",
    cam: [
      [0, 0.3, 0.55, 1.4],
      [1, 0.82, 0.68, 1.7],
    ],
  },
  {
    art: "19-asses",
    at: [30],
    tone: "road",
    cam: [
      [0, 0.22, 0.55, 1.4],
      [1, 0.6, 0.6, 1.5],
    ],
  },
  {
    art: "20-fallnot",
    at: [31],
    tone: "road",
    cam: [
      [0, 0.68, 0.6, 1.6],
      [1, 0.35, 0.4, 1.25],
    ],
  },
  // Canaan.
  {
    art: "21-canaan",
    at: [33],
    tone: "canaan",
    cam: [
      [0, 0.3, 0.55, 1.4],
      [1, 0.75, 0.4, 1.5],
    ],
  },
  {
    art: "22-told",
    at: [34],
    tone: "canaan",
    cam: [
      [0, 0.65, 0.5, 1.5],
      [1, 0.4, 0.52, 1.15],
    ],
  },
  {
    art: "23-fainted",
    at: [36],
    tone: "canaan",
    cam: [
      [0, 0.48, 0.5, 1.2],
      [1, 0.47, 0.5, 1.7],
    ],
  },
  {
    art: "22-told",
    at: [37],
    tone: "canaan",
    cam: [
      [0, 0.25, 0.58, 1.6],
      [1, 0.6, 0.5, 1.3],
    ],
  },
  {
    art: "24-enough",
    at: [37, "when", -0.3],
    tone: "evening",
    cam: [
      [0, 0.72, 0.62, 1.6],
      [1, 0.45, 0.5, 1.3],
    ],
  },
  {
    art: "24-enough",
    at: [38],
    tone: "evening",
    cam: [
      [0, 0.4, 0.45, 1.6],
      [0.6, 0.6, 0.42, 1.3],
      [1, 0.65, 0.4, 1.15],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  2: 1.6,
  3: 1.8,
  4: 2.4,
  6: 1.6,
  7: 1.8,
  11: 1.2,
  12: 1.4,
  13: 1.2,
  14: 1.2,
  15: 1.4,
  16: 1.2,
  17: 1.2,
  18: 1.4,
  19: 1.2,
  20: 2.6,
  21: 1.6,
  22: 2.6,
  23: 1.4,
  28: 2.4,
  29: 1.4,
  30: 1.4,
  31: 2,
  33: 2.6,
  34: 1.6,
  36: 1.4,
  37: 1.6,
  38: 2,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  hall: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.35],
    [[10], 0.3],
    [[10, "whom", 0], 0.1],
    [[11, "for", 0], 0.3],
    [[11, null, 0.3], 0.3],
    [[12], 0],
    [[14, null, 0.6], 0],
    [[15], 0.3],
    [[15, null, 0.3], 0.3],
    [[16], 0],
    [[17, null, 0.6], 0],
    [[18], 0.3],
    [[27, null, 0.3], 0.3],
    [[28], 0],
    [[28, null, 0.6], 0],
    [[29], 0.25],
    [[29, null, 0.3], 0.25],
    [[30], 0],
  ],
  unease: [
    [[5], 0],
    [[6], 0.3],
    [[6, null, 0.3], 0.3],
    [[7], 0.15],
    [[10], 0.15],
    [[10, "whom", 0], 0.3],
    [[11, "for", 0], 0],
  ],
  dry: [
    [[10, "whom", -0.3], 0],
    [[10, "whom", 0.5], 0.3],
    [[11, "for", -0.3], 0.3],
    [[11, "for", 0.5], 0],
    [[11, null, 0.6], 0],
    [[12], 0.35],
    [[12, null, 0.3], 0.35],
    [[13], 0],
    [[17], 0],
    [[17, "for", 0], 0.3],
    [[17, null, 0.3], 0.3],
    [[18], 0],
  ],
  river: [
    [[12, null, 0.6], 0],
    [[13], 0.2],
    [[14], 0.3],
    [[14, null, 0.3], 0.3],
    [[15], 0],
    [[15, null, 0.6], 0],
    [[16], 0.3],
    [[17], 0.15],
    [[17, "for", 0], 0],
    [[18, null, 0.6], 0],
    [[19], 0.25],
    [[19, "haste", 0], 0],
  ],
  fold: [
    [[16], 0],
    [[16, "thy", 0], 0.25],
    [[16, null, 0.3], 0.25],
    [[17], 0],
  ],
  road: [
    [[26], 0],
    [[26, "take", 0], 0.25],
    [[26, null, 0.3], 0.25],
    [[27], 0],
    [[27, null, 0.6], 0],
    [[28], 0.3],
    [[28, null, 0.3], 0.3],
    [[29], 0],
    [[29, null, 0.6], 0],
    [[30], 0.3],
    [[33, null, 0.3], 0.3],
    [[34], 0],
  ],
  green: [
    [[32, null, 0.6], 0],
    [[33], 0.2],
    [[34], 0.35],
    [[37], 0.35],
    [[37, "when", 0], 0.15],
    [[39, null, 10], 0.1],
  ],
  dusk: [
    [[37], 0],
    [[37, "when", 0], 0.3],
    [[39, null, 10], 0.3],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["steps", [1, null, 0.2], 0.3, 0.3],
  ["shut", [2, "while", -0.3], 0.35, 0.3],
  ["breath", [3, "wept", -0.2], 0.3, 0],
  ["lyre-dark", [5, "doth", -0.2], 0.3, 0],
  ["steps", [9, "came", -0.2], 0.25, 0],
  ["lyre-dark", [10, "whom", -0.3], 0.3, 0],
  ["light", [11, "God", -0.3], 0.3, 0],
  ["gust", [12, "famine", -0.3], 0.3, 0],
  ["lyre-day", [13, "God", -0.3], 0.3, 0],
  ["rise", [14, "God", -0.3], 0.3, 0],
  ["haste", [15], 0.3, 0],
  ["herd", [16, "flocks", -0.2], 0.3, 0.3],
  ["gust", [17, "famine", -0.3], 0.25, 0],
  ["lyre-day", [19, "glory", -0.3], 0.3, 0],
  ["breath", [20, "wept", -0.2], 0.3, 0],
  ["lyre-day", [21, "kissed", -0.3], 0.35, 0],
  ["horn", [22, "Pharaoh", -0.3], 0.25, 0.3],
  ["creak", [26, "wagons", -0.2], 0.3, 0.2],
  ["creak", [28, "wagons", -0.2], 0.3, -0.2],
  ["pluck", [29, "three", -0.1], 0.3, 0.2],
  ["herd", [30, "asses", -0.2], 0.3, 0],
  ["gate", [31, "departed", -0.3], 0.3, 0],
  ["steps", [33, "went", -0.2], 0.3, 0],
  ["creak", [33, "came", -0.2], 0.25, 0.2],
  ["haste", [34], 0.25, 0],
  ["lyre-dark", [36, "fainted", -0.3], 0.3, 0],
  ["creak", [37, "wagons", -0.3], 0.3, 0.3],
  ["rise", [37, "revived", -0.4], 0.35, 0],
  ["lyre-day", [39, "Joseph", -0.3], 0.35, 0],
  ["lyre-end", [39, null, 0.8], 0.9, 0],
];

export const GENESIS_45: Story = {
  folder: "genesis-45",
  cover: "05-iamjoseph",
  lines,
  tones: TONES,
  // God does not speak in this chapter.
  god: TONES.hall,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
