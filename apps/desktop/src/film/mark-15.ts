// Mark 15 in pictures and sounds, on the words of the King James Version: before Pilate, the
// purple robe, the way to Golgotha, the darkness from the sixth hour to the ninth, the veil rent in
// twain, and the tomb. Jesus is never shown by his face: a bound man in a plain robe, seen from
// behind or far off. No wound is shown, and nobody on a cross is seen near: the crosses stand far
// off and small, or are seen from directly behind.

import { type At, INKED, LIGHT, type Scene, type Single, type Story } from "./film";
import lines from "./mark-15.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is the king's purple: the robe
// put on him in mockery, the board over the cross, and the veil of the temple.
const PURPLE = oklch(0.52, 0.19, 355);

const TONES = {
  morning: {
    paper: oklch(0.93, 0.05, 85),
    ink: oklch(0.26, 0.075, 262),
    ember: PURPLE,
    dusk: 0.05,
  },
  hall: { paper: oklch(0.9, 0.04, 95), ink: oklch(0.24, 0.075, 264), ember: PURPLE, dusk: 0.1 },
  cell: { paper: oklch(0.68, 0.05, 268), ink: oklch(0.12, 0.05, 272), ember: PURPLE, dusk: 0.55 },
  square: { paper: oklch(0.94, 0.05, 88), ink: oklch(0.26, 0.075, 262), ember: PURPLE, dusk: 0 },
  yard: { paper: oklch(0.86, 0.04, 270), ink: oklch(0.2, 0.07, 268), ember: PURPLE, dusk: 0.25 },
  road: { paper: oklch(0.92, 0.06, 75), ink: oklch(0.25, 0.075, 262), ember: PURPLE, dusk: 0.05 },
  hill: { paper: oklch(0.9, 0.045, 250), ink: oklch(0.22, 0.075, 264), ember: PURPLE, dusk: 0.15 },
  dark: { paper: oklch(0.6, 0.045, 272), ink: oklch(0.07, 0.04, 280), ember: PURPLE, dusk: 0.62 },
  temple: { paper: oklch(0.86, 0.07, 80), ink: oklch(0.17, 0.06, 272), ember: PURPLE, dusk: 0.25 },
  clearing: {
    paper: oklch(0.78, 0.045, 262),
    ink: oklch(0.15, 0.06, 268),
    ember: PURPLE,
    dusk: 0.45,
  },
  evening: { paper: oklch(0.87, 0.07, 55), ink: oklch(0.2, 0.075, 268), ember: PURPLE, dusk: 0.35 },
  dusk: { paper: oklch(0.76, 0.045, 268), ink: oklch(0.13, 0.055, 270), ember: PURPLE, dusk: 0.55 },
} satisfies Record<string, Tone>;

const DUST: Scene["bits"] = [3, 0.04, 0.6, 0.15];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // Before Pilate.
  {
    art: "01-morning",
    at: 0,
    tone: "morning",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.5, 0.55, 1.6],
    ],
  },
  {
    art: "02-pilate",
    at: [1],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.5, 0.42, 0.5, 1.4],
      [1, 0.62, 0.45, 2],
    ],
  },
  {
    art: "03-accused",
    at: [5],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.45, 1.5],
    ],
  },
  {
    art: "04-silence",
    at: [5, "but", -0.3],
    tone: "hall",
    cam: [
      [0, 0.45, 0.55, 1],
      [1, 0.4, 0.62, 1.4],
    ],
  },
  {
    art: "02-pilate",
    at: [6],
    tone: "hall",
    cam: [
      [0, 0.62, 0.45, 1.9],
      [1, 0.5, 0.5, 1.2],
    ],
  },
  {
    art: "04-silence",
    at: [8],
    tone: "hall",
    cam: [
      [0, 0.4, 0.62, 1.4],
      [1, 0.4, 0.65, 1.7],
    ],
  },
  {
    art: "02-pilate",
    at: [8, "so", -0.3],
    tone: "hall",
    cam: [
      [0, 0.6, 0.45, 1.6],
      [1, 0.62, 0.45, 2.2],
    ],
  },
  // Barabbas.
  {
    art: "06-multitude",
    at: [9],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.6, 1.4],
    ],
  },
  {
    art: "05-barabbas",
    at: [10],
    tone: "cell",
    cam: [
      [0, 0.65, 0.3, 1.4],
      [1, 0.48, 0.6, 1.5],
    ],
  },
  {
    art: "06-multitude",
    at: [11],
    tone: "square",
    cam: [
      [0, 0.5, 0.6, 1.4],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "06-multitude",
    at: [12],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.63, 0.28, 2],
    ],
  },
  {
    art: "03-accused",
    at: [14],
    tone: "hall",
    cam: [
      [0, 0.3, 0.5, 1.6],
      [1, 0.7, 0.5, 1.6],
    ],
  },
  {
    art: "07-priests",
    at: [15],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.42, 0.6, 1.5],
    ],
  },
  {
    art: "06-multitude",
    at: [16],
    tone: "square",
    cam: [
      [0, 0.63, 0.28, 2],
      [1, 0.55, 0.4, 1.4],
    ],
  },
  {
    art: "08-crucify",
    at: [18],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.4, 0.4, 1.4],
    ],
  },
  {
    art: "06-multitude",
    at: [20],
    tone: "square",
    cam: [
      [0, 0.55, 0.4, 1.4],
      [1, 0.63, 0.28, 2.1],
    ],
  },
  {
    art: "08-crucify",
    at: [22],
    tone: "square",
    cam: [
      [0, 0.7, 0.3, 1.8],
      [1, 0.4, 0.4, 1.5],
    ],
  },
  {
    art: "09-released",
    at: [24],
    tone: "square",
    cam: [
      [0, 0.42, 0.6, 1.3],
      [1, 0.72, 0.38, 1.8],
    ],
  },
  {
    art: "10-pillar",
    at: [24, "delivered", -0.4],
    tone: "yard",
    cam: [
      [0, 0.3, 0.45, 1.3],
      [1, 0.6, 0.65, 1.4],
    ],
  },
  // The purple robe.
  {
    art: "11-band",
    at: [25],
    tone: "yard",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.5, 0.4, 1.4],
    ],
  },
  {
    art: "12-purple",
    at: [26],
    tone: "yard",
    cam: [
      [0, 0.5, 0.6, 1.1],
      [1, 0.52, 0.4, 1.7],
    ],
  },
  {
    art: "13-hail",
    at: [27],
    tone: "yard",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.45, 1.3],
    ],
  },
  {
    art: "13-hail",
    at: [29],
    tone: "yard",
    cam: [
      [0, 0.3, 0.42, 1.7],
      [1, 0.7, 0.42, 1.7],
    ],
  },
  {
    art: "14-own",
    at: [30],
    tone: "yard",
    cam: [
      [0, 0.45, 0.75, 1.5],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "15-ledout",
    at: [30, "led", -0.4],
    tone: "road",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.5],
    ],
    bits: DUST,
  },
  // The way to Golgotha.
  {
    art: "16-simon",
    at: [31],
    tone: "road",
    cam: [
      [0, 0.35, 0.45, 1.4],
      [1, 0.6, 0.4, 1.3],
    ],
    bits: DUST,
  },
  {
    art: "17-golgotha",
    at: [32],
    tone: "road",
    cam: [
      [0, 0.5, 0.6, 1],
      [1, 0.4, 0.3, 1.6],
    ],
  },
  {
    art: "18-myrrh",
    at: [33],
    tone: "hill",
    cam: [
      [0, 0.45, 0.45, 1],
      [1, 0.35, 0.4, 1.4],
    ],
  },
  {
    art: "19-lots",
    at: [34],
    tone: "hill",
    cam: [
      [0, 0.5, 0.4, 1.1],
      [1, 0.46, 0.62, 1.6],
    ],
  },
  {
    art: "20-three",
    at: [35],
    tone: "hill",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.58, 0.58, 1.5],
    ],
  },
  {
    art: "21-title",
    at: [36],
    tone: "hill",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.48, 0.56, 1.5],
    ],
  },
  {
    art: "20-three",
    at: [37],
    tone: "hill",
    cam: [
      [0, 0.3, 0.66, 1.7],
      [1, 0.62, 0.6, 1.7],
    ],
  },
  // They that passed by.
  {
    art: "22-passers",
    at: [39],
    tone: "hill",
    cam: [
      [0, 0.35, 0.6, 1.3],
      [1, 0.6, 0.35, 1.5],
    ],
  },
  {
    art: "23-mockers",
    at: [42],
    tone: "hill",
    cam: [
      [0, 0.4, 0.5, 1.1],
      [1, 0.62, 0.4, 1.4],
    ],
  },
  {
    art: "20-three",
    at: [45],
    tone: "hill",
    cam: [
      [0, 0.6, 0.6, 1.6],
      [1, 0.55, 0.5, 1.1],
    ],
  },
  // The sixth hour to the ninth.
  {
    art: "24-darkness",
    at: [46],
    tone: "dark",
    cam: [
      [0, 0.5, 0.4, 1],
      [1, 0.4, 0.6, 1.3],
    ],
    cut: INKED,
  },
  {
    art: "25-cry",
    at: [47],
    tone: "dark",
    cam: [
      [0, 0.68, 0.75, 1.7],
      [1, 0.5, 0.45, 1],
    ],
  },
  {
    art: "22-passers",
    at: [50],
    tone: "dark",
    cam: [
      [0, 0.35, 0.6, 1.5],
      [1, 0.45, 0.55, 1.2],
    ],
  },
  {
    art: "26-sponge",
    at: [52],
    tone: "dark",
    cam: [
      [0, 0.42, 0.62, 1.3],
      [1, 0.62, 0.3, 1.4],
    ],
  },
  {
    art: "24-darkness",
    at: [54],
    tone: "dark",
    cam: [
      [0, 0.3, 0.66, 1.5],
      [1, 0.28, 0.68, 1.6],
    ],
  },
  // The veil, and the centurion.
  {
    art: "27-veil",
    at: [55],
    tone: "temple",
    cam: [
      [0, 0.5, 0.22, 1.6],
      [1, 0.5, 0.6, 1.05],
    ],
    cut: LIGHT,
  },
  {
    art: "28-centurion",
    at: [56],
    tone: "clearing",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.32, 0.35, 1.5],
    ],
  },
  {
    art: "29-women",
    at: [58],
    tone: "clearing",
    cam: [
      [0, 0.4, 0.55, 1.3],
      [1, 0.65, 0.35, 1.4],
    ],
  },
  // The tomb.
  {
    art: "30-joseph",
    at: [60],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.45, 0.5, 1.4],
    ],
  },
  {
    art: "30-joseph",
    at: [62],
    tone: "evening",
    cam: [
      [0, 0.45, 0.5, 1.4],
      [1, 0.78, 0.35, 1.9],
    ],
  },
  {
    art: "31-linen",
    at: [64],
    tone: "evening",
    cam: [
      [0, 0.4, 0.6, 1.2],
      [1, 0.6, 0.6, 1.4],
    ],
  },
  {
    art: "32-stone",
    at: [64, "rolled", -0.5],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.62, 0.55, 1.4],
    ],
  },
  {
    art: "33-beheld",
    at: [65],
    tone: "dusk",
    cam: [
      [0, 0.55, 0.65, 1.5],
      [1, 0.55, 0.42, 1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.6,
  5: 1.4,
  6: 1.2,
  8: 1.4,
  9: 2.2,
  10: 1.2,
  11: 1.4,
  12: 1,
  14: 1.2,
  15: 1.2,
  16: 1.2,
  18: 0.8,
  20: 1.2,
  22: 0.8,
  24: 1.8,
  25: 2.2,
  26: 1.2,
  27: 1,
  29: 1.2,
  30: 1.6,
  31: 1.8,
  32: 1.6,
  33: 1.4,
  34: 1.6,
  35: 2.2,
  36: 1.4,
  37: 1.4,
  39: 1.8,
  42: 1.4,
  45: 1.4,
  46: 3,
  47: 2.6,
  50: 1.6,
  52: 1.4,
  54: 2.6,
  55: 3.4,
  56: 2.2,
  58: 2.2,
  60: 2.6,
  62: 1.2,
  64: 2,
  65: 2.4,
};

const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  hall: [
    [0, 0],
    [[0, null, 0.4], 0],
    [[1], 0.25],
    [[8, null, 0.4], 0.25],
    [[9], 0],
    [[13, null, 0.4], 0],
    [[14], 0.2],
    [[14, null, 0.3], 0.2],
    [[15], 0],
    [[59, null, 0.8], 0],
    [[60], 0.2],
    [[63, null, 0.4], 0.2],
    [[64], 0],
  ],
  unease: [
    [[14, null, 0.4], 0],
    [[15], 0.3],
    [[23, null, 0.4], 0.3],
    [[24], 0.15],
    [[24, null, 0.6], 0.15],
    [[25], 0.35],
    [[30, "led", -0.4], 0.35],
    [[30, null, 0.4], 0.15],
    [[38, null, 0.6], 0.15],
    [[39], 0.25],
    [[45, null, 0.4], 0.25],
    [[46], 0],
  ],
  dry: [
    [[31, null, 0.6], 0],
    [[32], 0.3],
    [[45, null, 0.4], 0.3],
    [[46], 0.1],
    [[54, null, 0.3], 0],
  ],
  deep: [
    [[45, null, 0.8], 0],
    [[46], 0.5],
    [[53, null, 0.4], 0.5],
    [[54], 0.3],
    [[54, null, 0.3], 0.3],
    [[54, null, 1.6], 0],
  ],
  dusk: [
    [[57, null, 0.8], 0],
    [[58], 0.3],
    [[64, "rolled", -0.5], 0.3],
    [[64, null, 0.4], 0],
  ],
  night: [
    [[64, "rolled", -0.5], 0],
    [[64, null, 0.4], 0.35],
    [[65, null, 9], 0.35],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-dark", 0.8, 0.4, 0],
  ["steps", 2.6, 0.3, -0.2],
  ["gate", [0, "delivered", -0.3], 0.3, 0],
  ["crowd", [5], 0.25, -0.2],
  ["crowd", [11], 0.35, 0],
  ["crowd", [15, "moved", -0.2], 0.3, 0.2],
  ["crowd", [18, "cried", -0.1], 0.45, 0],
  ["crowd", [22, "cried", -0.1], 0.5, 0],
  ["gate", [24, "released", -0.2], 0.35, -0.3],
  ["steps", [24, "delivered", -0.2], 0.3, 0.3],
  ["steps", [25], 0.3, 0],
  ["crowd", [25, "call", -0.2], 0.3, 0],
  ["lyre-dark", [26, "platted", -0.2], 0.3, 0],
  ["crowd", [27, "salute", -0.2], 0.3, 0],
  ["steps", [30, "led", -0.3], 0.35, 0],
  ["gate", [30, "led", 0.4], 0.3, 0],
  ["steps", [31, "compel", -0.2], 0.3, 0.2],
  ["gust", [32, "Golgotha", -0.3], 0.3, 0],
  ["pluck", [34, "casting", -0.1], 0.3, 0.2],
  ["thunder-far", [35, "crucified", -0.2], 0.25, 0],
  ["crowd", [39, "railed", -0.2], 0.3, 0.2],
  ["crowd", [42, "mocking", -0.2], 0.25, -0.2],
  ["gust", [46, "darkness", -0.4], 0.45, 0],
  ["thunder-far", [46, "over", 0], 0.35, 0],
  ["lyre-dark", [47, "cried", -0.3], 0.35, 0],
  ["haste", [52, "ran", -0.2], 0.3, 0.2],
  ["thunder", [54, null, 0.3], 0.5, 0],
  ["gust", [55, "rent", -0.3], 0.5, 0],
  ["light", [55, "from", 0], 0.35, 0],
  ["light", [57, "Truly", -0.2], 0.3, 0],
  ["lyre-day", [57, null, 0.4], 0.35, 0],
  ["steps", [61, "went", -0.2], 0.25, 0],
  ["steps", [64, "took", -0.2], 0.25, 0],
  ["shut", [64, "rolled", 0.2], 0.5, 0],
  ["stars", [65, "beheld", 0], 0.25, 0],
  ["lyre-end", [65, null, 0.8], 0.8, 0],
];

export const MARK_15: Story = {
  folder: "mark-15",
  cover: "20-three",
  lines,
  tones: TONES,
  god: TONES.morning,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
