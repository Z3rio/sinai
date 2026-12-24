// Psalm 23 in pictures and sounds, on the words of the King James Version. The one who says it is a
// young sheep. The shepherd is the LORD, so he is never shown: only his crook, its shadow, and light.

import { type At, INKED, LIGHT, type Scene, type Single, type Story, SWAY, SWELL } from "./film";
import { oklch, type Tone } from "./press";
import lines from "./psalm-23.json";

// The ink is the deep plum of the books of poetry. The second colour is gold, and it is the
// shepherd's: his crook, his light, the oil and the open door.
const GOLD = oklch(0.82, 0.16, 80);
const TONES = {
  dawn: { paper: oklch(0.93, 0.055, 82), ink: oklch(0.24, 0.085, 305), ember: GOLD, dusk: 0.1 },
  pasture: { paper: oklch(0.94, 0.07, 112), ink: oklch(0.25, 0.09, 302), ember: GOLD, dusk: 0 },
  waters: { paper: oklch(0.94, 0.035, 165), ink: oklch(0.24, 0.085, 300), ember: GOLD, dusk: 0 },
  shadow: {
    paper: oklch(0.78, 0.035, 295),
    ink: oklch(0.12, 0.05, 305),
    ember: oklch(0.88, 0.14, 88),
    dusk: 0.38,
  },
  table: { paper: oklch(0.95, 0.05, 88), ink: oklch(0.24, 0.085, 305), ember: GOLD, dusk: 0 },
  evening: { paper: oklch(0.9, 0.075, 55), ink: oklch(0.22, 0.085, 308), ember: GOLD, dusk: 0.25 },
  night: {
    paper: oklch(0.85, 0.045, 300),
    ink: oklch(0.15, 0.07, 305),
    ember: oklch(0.86, 0.15, 84),
    dusk: 0.4,
  },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // The fields of Bethlehem, where Luke 2 has its shepherds.
  {
    art: "luke-2/14-peace",
    at: 0,
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.5, 0.4, 1.3],
    ],
    rays: [0.5, 0.33, 0.06, 1],
  },
  {
    art: "01-flock",
    at: [0],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.42, 1.0],
      [1, 0.62, 0.52, 1.45],
    ],
    spots: [[SWAY, 0.5, 0.88, 1, 0.24, 0.006, 0.8]],
  },
  {
    art: "02-pasture",
    at: [1],
    tone: "pasture",
    cam: [
      [0, 0.45, 0.48, 1.1],
      [1, 0.68, 0.6, 1.5],
    ],
    spots: [[SWAY, 0.6, 0.12, 0.7, 0.24, 0.007, 0.7]],
  },
  {
    art: "03-waters",
    at: [1, "he", -0.3],
    tone: "waters",
    cam: [
      [0, 0.5, 0.4, 1.0],
      [0.55, 0.62, 0.48, 1.35],
      [1, 0.5, 0.66, 1.6],
    ],
    spots: [[SWELL, 0.5, 0.5, 0.9, 0.3, 0.006, 0.6]],
  },
  {
    art: "04-paths",
    at: [2, "leadeth", -0.4],
    tone: "pasture",
    cam: [
      [0, 0.26, 0.64, 1.6],
      [1, 0.9, 0.22, 1.5],
    ],
  },
  // The valley.
  {
    art: "05-valley",
    at: [3],
    tone: "shadow",
    cut: INKED,
    poses: [[[3, "art", -0.5], "05-valley-2"]],
    cam: [
      [0, 0.5, 0.25, 1.2],
      [0.5, 0.5, 0.5, 1.0],
      [1, 0.5, 0.7, 1.9],
    ],
    bits: [3, 0.03, 0.3, 0.12],
  },
  {
    art: "06-staff",
    at: [3, "thy", -0.3],
    tone: "shadow",
    cam: [
      [0, 0.5, 0.35, 1.25],
      [1, 0.45, 0.5, 1.45],
    ],
  },
  // The table, and the house.
  {
    art: "07-table",
    at: [4],
    tone: "table",
    cut: LIGHT,
    cam: [
      [0, 0.5, 0.3, 1.25],
      [1, 0.5, 0.58, 1.45],
    ],
  },
  {
    art: "08-cup",
    at: [4, "anointest", -0.4],
    tone: "table",
    cam: [
      [0, 0.55, 0.3, 1.5],
      [1, 0.5, 0.52, 1.2],
    ],
  },
  {
    art: "09-follow",
    at: [5],
    tone: "evening",
    cam: [
      [0, 0.48, 0.7, 1.5],
      [1, 0.645, 0.42, 1.1],
    ],
  },
  {
    art: "10-house",
    at: [5, "dwell", -0.6],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [0.6, 0.5, 0.52, 1.5],
      [1, 0.5, 0.5, 1.7],
    ],
    rays: [0.5, 0.48, 0.07, 1],
    bits: [1, 0.04, 0.3, 0.14],
  },
];

// The pause before a line, where it is not the usual one.
const HOLD: Record<number, number> = { 0: 5.8, 1: 2.2, 2: 2.2, 3: 2.6, 4: 2.6, 5: 2.6 };
const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  fold: [
    [0, 0.7],
    [[1], 0.9],
    [[2, "leadeth", 0], 0.7],
    [[3], 0],
    [[4, null, 0.5], 0],
    [[5], 0.6],
    [[5, "dwell", 0], 0],
  ],
  green: [
    [0, 0.5],
    [[1], 0.8],
    [[1, "he", 0], 0.45],
    [[2, null, 0], 0.5],
    [[3], 0],
  ],
  river: [
    [[1, "he", -0.8], 0],
    [[1, "he", 0.4], 0.7],
    [[2, "leadeth", -0.4], 0.6],
    [[2, "leadeth", 0.8], 0],
  ],
  unease: [
    [[2, null, 0.6], 0],
    [[3], 0.9],
    [[3, "art", 0], 0.55],
    [[3, "thy", 0.6], 0.3],
    [[4], 0],
  ],
  garden: [
    [[3, null, 1], 0],
    [[4], 0.8],
    [[5], 0.55],
    [[5, "dwell", 0], 0],
  ],
  night: [
    [[5, "dwell", -0.6], 0],
    [[5, "dwell", 0.8], 0.7],
    [[5, null, 7], 0.6],
    [[5, null, 13], 0],
  ],
};

// Single sounds: [name, when, how loud, where (-1 left to 1 right)].
const SOUNDS: Single[] = [
  ["lyre-open", 0.3, 0.45, 0],
  ["pipe", [1, "he", 0], 0.32, 0.2],
  ["gust", [3], 0.5, 0],
  ["thunder-far", [3, "shadow", -0.3], 0.4, -0.2],
  ["light", [3, "art", -0.8], 0.45, 0],
  ["lyre-day", [4], 0.5, 0],
  ["wings", [5, "follow", -0.3], 0.4, 0.2],
  ["lyre-end", [5, null, 0.8], 0.9, 0],
];

export const PSALM_23: Story = {
  folder: "psalm-23",
  cover: "01-flock",
  lines,
  tones: TONES,
  god: TONES.table,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
