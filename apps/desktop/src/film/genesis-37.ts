// Genesis 37 in pictures and sounds, on the words of the King James Version: the coat, the two
// dreams, the errand to Shechem and Dothan, the pit, the caravan and the twenty pieces of silver,
// the coat brought home, and a father who will not be comforted. The brothers are dark shapes seen
// from behind; of the kid nothing is shown but that it stands tied beside the coat.

import type { At, Scene, Single, Story } from "./film";
import lines from "./genesis-37.json";
import { oklch, type Tone } from "./press";

// The second colour is red, and only ever Joseph's coat.
const COAT = oklch(0.57, 0.2, 27);

const TONES = {
  day: { paper: oklch(0.935, 0.045, 92), ink: oklch(0.24, 0.05, 150), ember: COAT, dusk: 0 },
  // Where they hate him.
  shade: { paper: oklch(0.9, 0.04, 96), ink: oklch(0.2, 0.045, 160), ember: COAT, dusk: 0.15 },
  dream: { paper: oklch(0.83, 0.045, 250), ink: oklch(0.17, 0.05, 265), ember: COAT, dusk: 0.45 },
  field: { paper: oklch(0.93, 0.05, 100), ink: oklch(0.25, 0.055, 140), ember: COAT, dusk: 0 },
  // The pit, and the caravan.
  waste: { paper: oklch(0.87, 0.06, 72), ink: oklch(0.19, 0.04, 150), ember: COAT, dusk: 0.3 },
  evening: { paper: oklch(0.81, 0.07, 55), ink: oklch(0.17, 0.035, 160), ember: COAT, dusk: 0.45 },
  night: { paper: oklch(0.78, 0.04, 235), ink: oklch(0.15, 0.04, 215), ember: COAT, dusk: 0.6 },
  egypt: { paper: oklch(0.92, 0.06, 85), ink: oklch(0.23, 0.045, 120), ember: COAT, dusk: 0.1 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // The coat.
  {
    art: "01-canaan",
    at: 0,
    tone: "day",
    cam: [
      [0, 0.62, 0.55, 1.5],
      [0.5, 0.45, 0.5, 1.2],
      [1, 0.3, 0.48, 1.5],
    ],
  },
  {
    art: "02-flock",
    at: [1],
    tone: "day",
    cam: [
      [0, 0.3, 0.45, 1.5],
      [1, 0.4, 0.55, 1.2],
    ],
  },
  {
    art: "02-flock",
    at: [1, "and", -0.3],
    tone: "day",
    cam: [
      [0, 0.45, 0.5, 1.3],
      [1, 0.78, 0.4, 1.9],
    ],
  },
  {
    art: "03-coat",
    at: [2],
    tone: "day",
    cam: [
      [0, 0.72, 0.58, 1.6],
      [1, 0.45, 0.5, 1.15],
    ],
  },
  {
    art: "03-coat",
    at: [2, "coat", -0.8],
    tone: "day",
    cam: [
      [0, 0.42, 0.5, 1.5],
      [1, 0.4, 0.52, 1.9],
    ],
  },
  {
    art: "04-hated",
    at: [3],
    tone: "shade",
    cam: [
      [0, 0.5, 0.38, 1.9],
      [1, 0.5, 0.6, 1.1],
    ],
  },
  // The two dreams.
  {
    art: "05-sheaves",
    at: [4],
    tone: "dream",
    cam: [
      [0, 0.5, 0.15, 1.6],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  {
    art: "05-sheaves",
    at: [7],
    tone: "dream",
    cam: [
      [0, 0.5, 0.6, 1.3],
      [0.45, 0.5, 0.42, 1.9],
      [1, 0.5, 0.42, 2],
    ],
  },
  {
    art: "05-sheaves",
    at: [7, "your", -0.3],
    tone: "dream",
    cam: [
      [0, 0.3, 0.62, 1.6],
      [1, 0.7, 0.62, 1.6],
    ],
  },
  {
    art: "06-reign",
    at: [8],
    tone: "shade",
    cam: [
      [0, 0.4, 0.42, 1.5],
      [1, 0.58, 0.42, 1.6],
    ],
  },
  {
    art: "06-reign",
    at: [10],
    tone: "shade",
    cam: [
      [0, 0.6, 0.45, 1.5],
      [1, 0.5, 0.6, 1],
    ],
  },
  {
    art: "07-stars",
    at: [11],
    tone: "dream",
    cam: [
      [0, 0.5, 0.8, 1.6],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "07-stars",
    at: [12, "the", -0.3],
    tone: "dream",
    cam: [
      [0, 0.2, 0.22, 1.7],
      [0.5, 0.85, 0.22, 1.7],
      [1, 0.5, 0.35, 1.4],
    ],
  },
  {
    art: "08-rebuked",
    at: [13],
    tone: "day",
    cam: [
      [0, 0.63, 0.55, 1.5],
      [1, 0.3, 0.45, 1.4],
    ],
  },
  {
    art: "08-rebuked",
    at: [14],
    tone: "day",
    cam: [
      [0, 0.4, 0.4, 1.5],
      [1, 0.6, 0.5, 1.25],
    ],
  },
  {
    art: "08-rebuked",
    at: [15],
    tone: "day",
    cam: [
      [0, 0.85, 0.5, 1.7],
      [1, 0.2, 0.4, 1.7],
    ],
  },
  // The errand.
  {
    art: "09-shechem",
    at: [16],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.58, 0.48, 1.6],
    ],
  },
  {
    art: "10-send",
    at: [17],
    tone: "day",
    cam: [
      [0, 0.45, 0.45, 1.2],
      [1, 0.4, 0.3, 1.6],
    ],
  },
  {
    art: "10-send",
    at: [19],
    tone: "day",
    cam: [
      [0, 0.6, 0.5, 1.6],
      [1, 0.62, 0.5, 1.8],
    ],
  },
  {
    art: "10-send",
    at: [21],
    tone: "day",
    cam: [
      [0, 0.4, 0.3, 1.6],
      [1, 0.8, 0.55, 1.5],
    ],
  },
  {
    art: "11-vale",
    at: [23],
    tone: "day",
    cam: [
      [0, 0.51, 0.52, 1.9],
      [1, 0.55, 0.4, 1.1],
    ],
  },
  {
    art: "12-wandering",
    at: [24],
    tone: "field",
    cam: [
      [0, 0.6, 0.45, 1.15],
      [1, 0.36, 0.5, 1.6],
    ],
  },
  {
    art: "12-wandering",
    at: [27],
    tone: "field",
    cam: [
      [0, 0.35, 0.52, 1.7],
      [0.45, 0.36, 0.5, 1.6],
      [1, 0.62, 0.36, 1.35],
    ],
  },
  {
    art: "13-dothan",
    at: [30],
    tone: "field",
    cam: [
      [0, 0.36, 0.46, 1.05],
      [1, 0.62, 0.45, 1.7],
    ],
  },
  // The pit.
  {
    art: "14-afar",
    at: [31],
    tone: "shade",
    cam: [
      [0, 0.51, 0.36, 2],
      [1, 0.5, 0.5, 1.2],
    ],
  },
  {
    art: "14-afar",
    at: [31, "conspired", -0.5],
    tone: "shade",
    cam: [
      [0, 0.2, 0.4, 1.6],
      [1, 0.8, 0.4, 1.6],
    ],
  },
  {
    art: "15-dreamer",
    at: [32],
    tone: "shade",
    cam: [
      [0, 0.26, 0.42, 1.6],
      [1, 0.45, 0.45, 1.3],
    ],
  },
  {
    art: "15-dreamer",
    at: [34, "cast", -0.4],
    tone: "shade",
    cam: [
      [0, 0.63, 0.43, 1.7],
      [1, 0.8, 0.55, 1.8],
    ],
  },
  {
    art: "16-reuben",
    at: [35],
    tone: "shade",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.5, 0.38, 1.5],
    ],
  },
  {
    art: "16-reuben",
    at: [37],
    tone: "shade",
    cam: [
      [0, 0.28, 0.42, 1.6],
      [1, 0.72, 0.42, 1.6],
    ],
  },
  {
    art: "14-afar",
    at: [40],
    tone: "shade",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.51, 0.38, 2.2],
    ],
  },
  {
    art: "17-stript",
    at: [40, "stript", -0.6],
    tone: "shade",
    cam: [
      [0, 0.55, 0.5, 1.15],
      [1, 0.45, 0.5, 1.5],
    ],
  },
  {
    art: "18-pit",
    at: [41],
    tone: "waste",
    cam: [
      [0, 0.5, 0.4, 1.1],
      [1, 0.8, 0.75, 2],
    ],
  },
  // The caravan.
  {
    art: "19-bread",
    at: [42],
    tone: "waste",
    cam: [
      [0, 0.6, 0.35, 1.3],
      [1, 0.45, 0.5, 1.6],
    ],
  },
  {
    art: "20-ishmeelites",
    at: [42, "behold", -0.3],
    tone: "waste",
    cam: [
      [0, 0.85, 0.55, 1.8],
      [1, 0.3, 0.4, 1.2],
    ],
  },
  {
    art: "21-judah",
    at: [43],
    tone: "waste",
    cam: [
      [0, 0.38, 0.42, 1.5],
      [1, 0.45, 0.35, 1.4],
    ],
  },
  {
    art: "21-judah",
    at: [45],
    tone: "waste",
    cam: [
      [0, 0.5, 0.3, 1.5],
      [1, 0.84, 0.28, 2],
    ],
  },
  {
    art: "21-judah",
    at: [46],
    tone: "waste",
    cam: [
      [0, 0.6, 0.7, 1.5],
      [1, 0.4, 0.65, 1.4],
    ],
  },
  {
    art: "20-ishmeelites",
    at: [47],
    tone: "waste",
    cam: [
      [0, 0.2, 0.35, 1.5],
      [1, 0.3, 0.4, 1.3],
    ],
  },
  {
    art: "22-lifted",
    at: [47, "and", -0.2],
    tone: "waste",
    cam: [
      [0, 0.3, 0.42, 1.5],
      [1, 0.7, 0.58, 1.7],
    ],
  },
  {
    art: "23-silver",
    at: [47, "sold", -0.3],
    tone: "waste",
    cam: [
      [0, 0.45, 0.45, 1.2],
      [1, 0.5, 0.6, 1.6],
    ],
  },
  {
    art: "24-led",
    at: [47, "brought", -0.6],
    tone: "waste",
    cam: [
      [0, 0.28, 0.55, 1.7],
      [1, 0.6, 0.35, 1.15],
    ],
  },
  // The coat brought home.
  {
    art: "25-notthere",
    at: [48],
    tone: "evening",
    cam: [
      [0, 0.75, 0.55, 1.6],
      [1, 0.35, 0.45, 1.5],
    ],
  },
  {
    art: "25-notthere",
    at: [49],
    tone: "evening",
    cam: [
      [0, 0.35, 0.4, 1.7],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "26-kid",
    at: [51],
    tone: "evening",
    cam: [
      [0, 0.5, 0.7, 1.4],
      [0.5, 0.47, 0.3, 1.6],
      [1, 0.25, 0.62, 1.5],
    ],
  },
  {
    art: "27-brought",
    at: [52],
    tone: "evening",
    cam: [
      [0, 0.4, 0.6, 1.2],
      [1, 0.55, 0.5, 1.5],
    ],
  },
  {
    art: "27-brought",
    at: [53],
    tone: "evening",
    cam: [
      [0, 0.55, 0.55, 1.6],
      [1, 0.72, 0.4, 1.8],
    ],
  },
  {
    art: "28-knew",
    at: [54],
    tone: "evening",
    cam: [
      [0, 0.3, 0.6, 1.4],
      [1, 0.55, 0.4, 1.5],
    ],
  },
  {
    art: "28-knew",
    at: [55, "an", -0.3],
    tone: "evening",
    cam: [
      [0, 0.6, 0.35, 1.9],
      [1, 0.75, 0.5, 1.7],
    ],
  },
  {
    art: "29-rent",
    at: [56],
    tone: "night",
    cam: [
      [0, 0.7, 0.68, 1.6],
      [1, 0.4, 0.5, 1.25],
    ],
  },
  {
    art: "30-comfort",
    at: [57],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.53, 0.5, 1.5],
    ],
  },
  {
    art: "30-comfort",
    at: [58],
    tone: "night",
    cam: [
      [0, 0.53, 0.52, 1.6],
      [1, 0.53, 0.56, 1.9],
    ],
  },
  {
    art: "31-wept",
    at: [59],
    tone: "night",
    cam: [
      [0, 0.4, 0.5, 1.5],
      [1, 0.45, 0.45, 1.3],
    ],
  },
  // Egypt.
  {
    art: "32-egypt",
    at: [60],
    tone: "egypt",
    cam: [
      [0, 0.3, 0.45, 1.15],
      [0.5, 0.6, 0.6, 1.5],
      [1, 0.69, 0.76, 1.7],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.6,
  2: 1.4,
  3: 1.4,
  4: 2.4,
  8: 1.6,
  11: 2.2,
  13: 2,
  16: 2.4,
  23: 1.6,
  24: 2,
  30: 1.6,
  31: 2.2,
  35: 1.4,
  40: 2.2,
  41: 1.6,
  42: 2.4,
  43: 1.4,
  47: 2,
  48: 2.6,
  51: 2.2,
  52: 1.6,
  54: 1.4,
  56: 2.2,
  57: 1.6,
  59: 1.6,
  60: 2.8,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  green: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.35],
    [[3, null, 0.3], 0.3],
    [[4], 0],
    [[7, null, 0.6], 0],
    [[8], 0.25],
    [[10, null, 0.3], 0.25],
    [[11], 0],
    [[12, null, 0.6], 0],
    [[13], 0.3],
    [[23, null, 0.3], 0.3],
    [[24], 0],
  ],
  fold: [
    [[0, null, 0.3], 0],
    [[1], 0.3],
    [[1, null, 0.3], 0.3],
    [[2], 0],
    [[15, null, 0.6], 0],
    [[16], 0.35],
    [[16, null, 0.3], 0.3],
    [[17], 0],
    [[29, null, 0.6], 0],
    [[30], 0.3],
    [[31], 0.2],
    [[31, "conspired", 0], 0],
  ],
  night: [
    [[3, null, 0.6], 0],
    [[4], 0.4],
    [[7, null, 0.3], 0.4],
    [[8], 0],
    [[10, null, 0.6], 0],
    [[11], 0.4],
    [[12, null, 0.3], 0.4],
    [[13], 0],
    [[55, null, 0.6], 0],
    [[56], 0.4],
    [[59, null, 0.3], 0.4],
    [[60], 0],
  ],
  unease: [
    [[2, null, 0.3], 0],
    [[3], 0.2],
    [[3, null, 0.3], 0.2],
    [[4], 0],
    [[8], 0],
    [[9], 0.2],
    [[10, null, 0.3], 0.25],
    [[11], 0],
    [[31], 0],
    [[31, "conspired", 0], 0.35],
    [[34, null, 0.3], 0.4],
    [[35], 0.25],
    [[39, null, 0.3], 0.25],
    [[40, "stript", 0], 0.45],
    [[41, null, 0.3], 0.45],
    [[42], 0.15],
    [[47], 0.15],
    [[47, "sold", 0], 0.35],
    [[47, null, 0.3], 0.35],
    [[48], 0.15],
    [[51], 0.3],
    [[55, null, 0.3], 0.35],
    [[56], 0],
  ],
  dry: [
    [[23, null, 0.6], 0],
    [[24], 0.3],
    [[29, null, 0.3], 0.3],
    [[30], 0.15],
    [[40], 0.2],
    [[41], 0.3],
    [[47, null, 0.3], 0.3],
    [[48], 0.2],
    [[50, null, 0.3], 0.2],
    [[51], 0],
  ],
  deep: [
    [[40, null, 0.3], 0],
    [[41], 0.35],
    [[41, null, 0.3], 0.35],
    [[42], 0],
  ],
  road: [
    [[42, "behold", -0.6], 0],
    [[42, "behold", 0.6], 0.3],
    [[42, null, 0.3], 0.3],
    [[43], 0.12],
    [[46, null, 0.3], 0.12],
    [[47], 0.3],
    [[47, null, 0.3], 0.3],
    [[48], 0],
    [[59, null, 0.6], 0],
    [[60], 0.25],
    [[60, null, 10], 0.2],
  ],
  dusk: [
    [[47, null, 0.6], 0],
    [[48], 0.3],
    [[55, null, 0.3], 0.3],
    [[56], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["herd", [1, "flock", -0.2], 0.3, 0.3],
  ["lyre-day", [2, "coat", -0.6], 0.35, 0],
  ["lyre-dark", [3, "hated", -0.3], 0.3, 0],
  ["stars", [4, "dreamed", -0.3], 0.35, 0],
  ["grow", [7, "arose", -0.2], 0.35, 0],
  ["leaves", [7, "your", 0], 0.3, 0],
  ["lyre-dark", [10, "hated", -0.3], 0.25, 0],
  ["stars", [11, "dreamed", -0.3], 0.35, 0],
  ["light", [12, "sun", -0.2], 0.35, -0.4],
  ["rise", [12, "eleven", -0.3], 0.3, 0],
  ["lyre-dark", [13, "rebuked", -0.3], 0.3, 0],
  ["herd", [16, "flock", -0.3], 0.3, 0],
  ["steps", [16, "went", -0.2], 0.25, 0],
  ["steps", [23, "sent", -0.2], 0.3, 0],
  ["gust", [24, "wandering", -0.3], 0.3, 0],
  ["steps", [30, "went", -0.2], 0.3, 0],
  ["herd", [30, "found", 0], 0.25, 0.3],
  ["lyre-dark", [31, "conspired", -0.3], 0.35, 0],
  ["breath", [36], 0.25, 0],
  ["steps", [40, "Joseph", -0.3], 0.25, 0],
  ["gust", [40, "stript", -0.2], 0.4, 0],
  ["thunder-far", [41, "cast", -0.1], 0.25, 0],
  ["lyre-dark", [41, "empty", -0.3], 0.3, 0],
  ["pluck", [47, "twenty", -0.1], 0.35, 0.2],
  ["pluck", [47, "silver", 0], 0.3, 0.2],
  ["steps", [47, "brought", -0.3], 0.3, 0.3],
  ["lyre-dark", [48, "behold", -0.2], 0.3, 0],
  ["breath", [50, "and", -0.2], 0.25, 0],
  ["lyre-dark", [51, "dipped", -0.3], 0.3, 0],
  ["steps", [52, "brought", -0.3], 0.25, 0],
  ["lyre-dark", [55, "rent", -0.3], 0.35, 0],
  ["breath", [56, "mourned", -0.3], 0.3, 0],
  ["crowd", [60, "sold", -0.3], 0.3, 0.2],
  ["lyre-end", [60, null, 0.8], 0.9, 0],
];

export const GENESIS_37: Story = {
  folder: "genesis-37",
  cover: "03-coat",
  lines,
  tones: TONES,
  // God does not speak in this chapter.
  god: TONES.day,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
