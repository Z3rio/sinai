// John 20 in pictures and sounds, on the words of the King James Version: the stone taken away, the
// linen clothes lying, Mary in the garden, and the room with its doors shut. Jesus is never shown by
// his face: a man in a cloak, seen from behind or far off. The angels are not figures: two lights.

import { type At, LIGHT, type Scene, type Single, type Story } from "./film";
import lines from "./john-20.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is the gold of the first day:
// the rising sun, the light in the empty tomb, and the cloak of the risen one.
const GOLD = oklch(0.8, 0.16, 78);
const GLOW = oklch(0.86, 0.15, 84);

const TONES = {
  night: { paper: oklch(0.76, 0.045, 262), ink: oklch(0.13, 0.055, 270), ember: GOLD, dusk: 0.55 },
  dawn: { paper: oklch(0.86, 0.06, 40), ink: oklch(0.2, 0.07, 270), ember: GOLD, dusk: 0.3 },
  tomb: { paper: oklch(0.7, 0.045, 265), ink: oklch(0.12, 0.05, 272), ember: GLOW, dusk: 0.5 },
  morning: { paper: oklch(0.95, 0.065, 85), ink: oklch(0.26, 0.075, 262), ember: GOLD, dusk: 0 },
  day: { paper: oklch(0.96, 0.05, 92), ink: oklch(0.27, 0.07, 260), ember: GOLD, dusk: 0 },
  evening: { paper: oklch(0.78, 0.05, 275), ink: oklch(0.14, 0.055, 272), ember: GOLD, dusk: 0.5 },
  room: { paper: oklch(0.84, 0.07, 70), ink: oklch(0.16, 0.055, 272), ember: GOLD, dusk: 0.3 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // When it was yet dark.
  {
    art: "01-dark",
    at: 0,
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.5],
    ],
  },
  {
    art: "02-stone",
    at: [0, "and", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.65, 0.55, 1.6],
    ],
  },
  {
    art: "03-runs",
    at: [0, null, 0.4],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.55, 0.45, 1.4],
    ],
  },
  {
    art: "04-tells",
    at: [1, "cometh", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.6, 0.55, 1.5],
    ],
  },
  {
    art: "02-stone",
    at: [2, "and", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.65, 0.55, 1.6],
      [1, 0.6, 0.55, 2],
    ],
  },
  // They ran both together.
  {
    art: "05-ran",
    at: [3],
    tone: "dawn",
    cam: [
      [0, 0.4, 0.55, 1.2],
      [1, 0.7, 0.55, 1.6],
    ],
  },
  {
    art: "06-stoop",
    at: [5],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.6, 1.5],
    ],
  },
  {
    art: "07-clothes",
    at: [5, "saw", -0.3],
    tone: "tomb",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.32, 0.6, 1.5],
    ],
  },
  {
    art: "08-wentin",
    at: [6],
    tone: "tomb",
    cam: [
      [0, 0.6, 0.5, 1],
      [1, 0.42, 0.55, 1.4],
    ],
  },
  {
    art: "07-clothes",
    at: [7],
    tone: "tomb",
    cam: [
      [0, 0.32, 0.6, 1.5],
      [1, 0.52, 0.53, 2],
    ],
  },
  {
    art: "09-believed",
    at: [8],
    tone: "tomb",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.5, 1.4],
    ],
  },
  {
    art: "07-clothes",
    at: [9],
    tone: "tomb",
    cam: [
      [0, 0.5, 0.5, 1.5],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "10-home",
    at: [10],
    tone: "morning",
    cam: [
      [0, 0.7, 0.7, 1.5],
      [1, 0.45, 0.65, 1.2],
    ],
  },
  // Mary stood without, weeping.
  {
    art: "11-weeping",
    at: [11],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.48, 0.58, 1.5],
    ],
  },
  {
    art: "12-lights",
    at: [12],
    tone: "tomb",
    cam: [
      [0, 0.42, 0.5, 1],
      [1, 0.62, 0.45, 1.2],
    ],
    cut: LIGHT,
  },
  {
    art: "12-lights",
    at: [14],
    tone: "tomb",
    cam: [
      [0, 0.62, 0.45, 1.2],
      [1, 0.85, 0.42, 1.4],
    ],
  },
  {
    art: "13-turned",
    at: [17],
    tone: "morning",
    cam: [
      [0, 0.55, 0.5, 1.1],
      [1, 0.35, 0.42, 1.6],
    ],
  },
  {
    art: "13-turned",
    at: [18],
    tone: "morning",
    cam: [
      [0, 0.35, 0.42, 1.6],
      [1, 0.28, 0.42, 2.1],
    ],
  },
  {
    art: "14-gardener",
    at: [20],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.4],
    ],
  },
  {
    art: "15-mary",
    at: [22],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.45, 1.3],
    ],
  },
  {
    art: "16-rabboni",
    at: [24],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.45, 0.7, 1.5],
    ],
  },
  {
    art: "17-ascend",
    at: [26],
    tone: "morning",
    cam: [
      [0, 0.5, 0.65, 1.4],
      [0.5, 0.48, 0.5, 1.2],
      [1, 0.6, 0.25, 1.6],
    ],
  },
  {
    art: "18-told",
    at: [28],
    tone: "day",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.55, 0.45, 1.4],
    ],
  },
  // The doors were shut.
  {
    art: "19-shut",
    at: [29],
    tone: "evening",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.6, 0.6, 1.6],
    ],
  },
  {
    art: "20-midst",
    at: [29, "came", -0.4],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.48, 0.45, 1.3],
    ],
  },
  {
    art: "20-midst",
    at: [30],
    tone: "room",
    cam: [
      [0, 0.48, 0.45, 1.3],
      [1, 0.48, 0.4, 1.6],
    ],
  },
  {
    art: "21-hands",
    at: [31],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.5, 1.25],
    ],
  },
  {
    art: "20-midst",
    at: [31, "Then", -0.3],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1.4],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "20-midst",
    at: [32],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.42, 1.4],
    ],
  },
  {
    art: "22-breathed",
    at: [34],
    tone: "room",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.52, 0.4, 1.4],
    ],
  },
  // Thomas.
  {
    art: "23-thomas",
    at: [37],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.7, 0.5, 0.55, 1.3],
      [1, 0.52, 0.55, 1.7],
    ],
  },
  {
    art: "21-hands",
    at: [41, "print", -0.4],
    tone: "room",
    cam: [
      [0, 0.35, 0.5, 1.5],
      [1, 0.65, 0.5, 1.5],
    ],
  },
  {
    art: "23-thomas",
    at: [41, "believe", -1],
    tone: "room",
    cam: [
      [0, 0.52, 0.55, 1.7],
      [1, 0.5, 0.5, 1.3],
    ],
  },
  {
    art: "19-shut",
    at: [42],
    tone: "evening",
    cam: [
      [0, 0.6, 0.6, 1.6],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "20-midst",
    at: [42, "then", -0.3],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.48, 0.45, 1.4],
    ],
  },
  {
    art: "24-reach",
    at: [44],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.52, 0.58, 1.4],
    ],
  },
  {
    art: "21-hands",
    at: [45, "behold", -0.3],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1.5],
      [1, 0.5, 0.5, 1.15],
    ],
  },
  {
    art: "24-reach",
    at: [45, "faithless", -0.7],
    tone: "room",
    cam: [
      [0, 0.52, 0.58, 1.4],
      [1, 0.63, 0.62, 1.8],
    ],
  },
  {
    art: "25-mylord",
    at: [46],
    tone: "room",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.6, 1.4],
    ],
  },
  {
    art: "25-mylord",
    at: [48],
    tone: "room",
    cam: [
      [0, 0.5, 0.6, 1.4],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "18-told",
    at: [49, "blessed", -0.3],
    tone: "day",
    cam: [
      [0, 0.55, 0.45, 1.4],
      [1, 0.65, 0.22, 1.8],
    ],
  },
  // These are written.
  {
    art: "26-written",
    at: [50],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.6, 0.4, 0.7, 1.4],
      [1, 0.62, 0.3, 1.6],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.6,
  3: 1.6,
  5: 1.2,
  6: 1.2,
  8: 1.4,
  9: 1.2,
  10: 1.6,
  11: 2.2,
  12: 1.4,
  13: 1,
  15: 1,
  17: 2,
  18: 1.2,
  20: 1.2,
  22: 2,
  23: 1.6,
  24: 2.2,
  26: 1.4,
  28: 2.2,
  29: 2.8,
  30: 1.2,
  31: 1.4,
  32: 1.4,
  34: 1.4,
  37: 2.6,
  38: 1,
  40: 1,
  42: 2.6,
  43: 1.2,
  44: 1.2,
  46: 2,
  47: 0.8,
  48: 2,
  50: 2.6,
  51: 1.2,
};

const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  night: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.3],
    [[2, null, 0.4], 0.3],
    [[3], 0],
  ],
  garden: [
    [[2, null, 0.6], 0],
    [[3], 0.3],
    [[5, "saw", -0.3], 0.3],
    [[5, "saw", 0.4], 0.1],
    [[9, null, 0.4], 0.1],
    [[10], 0.35],
    [[11, null, 0.4], 0.35],
    [[12], 0.12],
    [[16, null, 0.4], 0.12],
    [[17], 0.3],
    [[28, null, 0.6], 0.3],
    [[29], 0],
  ],
  dusk: [
    [[28, null, 0.8], 0],
    [[29], 0.35],
    [[29, "came", -0.4], 0.35],
    [[29, "came", 0.4], 0.1],
    [[36, null, 0.6], 0.1],
    [[37], 0],
    [[41, null, 0.8], 0],
    [[42], 0.35],
    [[42, "then", -0.3], 0.35],
    [[42, "then", 0.4], 0.1],
    [[49, "blessed", -0.3], 0.1],
    [[49, "blessed", 0.4], 0],
  ],
  green: [
    [[49, "blessed", -0.3], 0],
    [[49, "blessed", 0.6], 0.3],
    [[51, null, 9], 0.3],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-dark", 0.8, 0.35, 0],
  ["steps", 2.6, 0.3, -0.1],
  ["light", [0, "and", -0.2], 0.3, 0],
  ["haste", [1], 0.35, 0],
  ["knock", [1, "cometh", -0.2], 0.35, 0.2],
  ["haste", [3, "went", -0.2], 0.35, -0.2],
  ["haste", [4], 0.3, 0.2],
  ["light", [5, "saw", -0.2], 0.3, 0],
  ["steps", [6, "went", -0.2], 0.25, 0],
  ["stars", [7, "but", -0.3], 0.25, 0],
  ["lyre-day", [8, "believed", -0.3], 0.35, 0],
  ["steps", [10], 0.25, 0],
  ["lyre-dark", [11, "weeping", -0.3], 0.3, 0],
  ["light", [12, "two", -0.3], 0.35, 0],
  ["stars", [12, "sitting", 0], 0.25, 0],
  ["light", [17, "saw", -0.3], 0.3, 0],
  ["stars", [23], 0.3, 0],
  ["lyre-day", [25], 0.45, 0],
  ["light", [27, "ascend", -0.3], 0.3, 0],
  ["haste", [28], 0.3, 0],
  ["shut", [29, "doors", -0.2], 0.4, 0],
  ["light", [29, "came", -0.3], 0.35, 0],
  ["lyre-day", [30], 0.35, 0],
  ["stars", [31, "hands", -0.2], 0.25, 0],
  ["breath", [34, "breathed", -0.2], 0.4, 0],
  ["light", [35], 0.3, 0],
  ["lyre-dark", [41], 0.3, 0],
  ["shut", [42, "doors", -0.3], 0.35, 0],
  ["light", [42, "then", -0.3], 0.35, 0],
  ["lyre-day", [47], 0.45, 0],
  ["stars", [49, "blessed", -0.3], 0.3, 0],
  ["lyre-end", [51, null, 0.8], 0.9, 0],
];

export const JOHN_20: Story = {
  folder: "john-20",
  cover: "07-clothes",
  lines,
  tones: TONES,
  god: TONES.day,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
