// Mark 4 in pictures and sounds, on the words of the King James Version: the parables told from a
// boat, of the sower, the candle, the seed that grows by itself and the mustard seed, and then the
// storm on the lake. Jesus is never shown by his face: a man in a cloak, seen from behind or far off.

import { type At, INKED, type Scene, type Single, type Story, SWAY, WIND } from "./film";
import lines from "./mark-4.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is the seed, what grows from
// it, and the cloak of the one who sows it: "The sower soweth the word."
const GOLD = oklch(0.8, 0.16, 78);

const TONES = {
  shore: {
    paper: oklch(0.94, 0.04, 95),
    ink: oklch(0.26, 0.075, 262),
    ember: GOLD,
    dusk: 0,
  },
  field: {
    paper: oklch(0.95, 0.055, 88),
    ink: oklch(0.27, 0.07, 258),
    ember: GOLD,
    dusk: 0,
  },
  scorch: {
    paper: oklch(0.92, 0.1, 70),
    ink: oklch(0.24, 0.07, 268),
    ember: oklch(0.66, 0.11, 62),
    dusk: 0.1,
  },
  thorns: {
    paper: oklch(0.86, 0.04, 112),
    ink: oklch(0.2, 0.06, 268),
    ember: oklch(0.72, 0.13, 80),
    dusk: 0.3,
  },
  shadow: {
    paper: oklch(0.8, 0.04, 282),
    ink: oklch(0.15, 0.06, 275),
    ember: GOLD,
    dusk: 0.5,
  },
  harvest: {
    paper: oklch(0.94, 0.075, 82),
    ink: oklch(0.26, 0.07, 262),
    ember: oklch(0.8, 0.17, 72),
    dusk: 0,
  },
  evening: {
    paper: oklch(0.89, 0.075, 58),
    ink: oklch(0.22, 0.075, 268),
    ember: GOLD,
    dusk: 0.3,
  },
  room: {
    paper: oklch(0.68, 0.05, 268),
    ink: oklch(0.12, 0.05, 272),
    ember: oklch(0.84, 0.16, 80),
    dusk: 0.55,
  },
  lit: {
    paper: oklch(0.93, 0.08, 80),
    ink: oklch(0.17, 0.055, 272),
    ember: oklch(0.84, 0.16, 80),
    dusk: 0.2,
  },
  night: {
    paper: oklch(0.78, 0.045, 255),
    ink: oklch(0.14, 0.055, 268),
    ember: GOLD,
    dusk: 0.5,
  },
  dusk: {
    paper: oklch(0.85, 0.07, 45),
    ink: oklch(0.19, 0.07, 270),
    ember: GOLD,
    dusk: 0.4,
  },
  storm: {
    paper: oklch(0.7, 0.045, 255),
    ink: oklch(0.12, 0.055, 270),
    ember: GOLD,
    dusk: 0.6,
  },
  calm: {
    paper: oklch(0.84, 0.035, 250),
    ink: oklch(0.13, 0.055, 268),
    ember: GOLD,
    dusk: 0.45,
  },
} satisfies Record<string, Tone>;

const RAIN: Scene["bits"] = [5, 0.2, 3.4, 0.34];
const DOWNPOUR: Scene["bits"] = [5, 0.32, 4, 0.42];

// The sower in two drawings, his hand in the bag and his arm flung out, one throw after another.
const SOWS = { arts: ["03-sower-2", "03-sower"], speed: 0.8 };

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // By the sea side.
  {
    art: "01-shore",
    at: 0,
    tone: "shore",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.62, 0.42, 1.6],
    ],
    spots: [[SWAY, 0.5, 0.4, 0.9, 0.2, 0.005, 0.7]],
  },
  {
    art: "02-boat",
    at: [0, "so", -0.3],
    tone: "shore",
    cam: [
      [0, 0.45, 0.5, 1.5],
      [1, 0.5, 0.45, 1.0],
    ],
    spots: [[SWAY, 0.5, 0.5, 0.9, 0.15, 0.005, 0.7]],
  },
  {
    art: "01-shore",
    at: [1],
    tone: "shore",
    cam: [
      [0, 0.35, 0.55, 1.7],
      [1, 0.66, 0.42, 1.9],
    ],
  },
  // The sower.
  {
    art: "03-sower",
    at: [2, "Behold", -0.3],
    tone: "field",
    round: SOWS,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.42, 0.42, 1.5],
    ],
  },
  {
    art: "04-wayside",
    at: [3, "some", -0.3],
    tone: "field",
    poses: [[[3, "devoured", -0.2], "04-wayside-2"]],
    cam: [
      [0, 0.52, 0.6, 1.5],
      [1, 0.45, 0.55, 1.15],
    ],
  },
  {
    art: "05-stony",
    at: [4],
    tone: "field",
    cam: [
      [0, 0.5, 0.66, 1.5],
      [1, 0.5, 0.42, 1.25],
    ],
  },
  {
    art: "05-stony-2",
    at: [5],
    tone: "scorch",
    rays: [0.52, 0.22, 0.2, 0],
    cam: [
      [0, 0.52, 0.3, 1.5],
      [1, 0.5, 0.55, 1.4],
    ],
  },
  {
    art: "06-thorns",
    at: [6],
    tone: "thorns",
    poses: [[[6, "grew", -0.1], "06-thorns-2"]],
    cam: [
      [0, 0.45, 0.66, 1.5],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  {
    art: "07-good",
    at: [7],
    tone: "harvest",
    cam: [
      [0, 0.5, 0.6, 1.3],
      [1, 0.5, 0.45, 1.0],
    ],
    spots: [[WIND, 0.5, 0.45, 0.9, 0.4, 0.012, 0.9]],
  },
  {
    art: "08-ears",
    at: [7, "some", -0.3],
    tone: "harvest",
    cam: [
      [0, 0.27, 0.45, 1.8],
      [0.45, 0.4, 0.42, 1.8],
      [1, 0.66, 0.42, 1.6],
    ],
  },
  {
    art: "02-boat",
    at: [8],
    tone: "shore",
    cam: [
      [0, 0.5, 0.45, 1.2],
      [1, 0.66, 0.38, 1.9],
    ],
  },
  // Alone with the twelve.
  {
    art: "10-alone",
    at: [10],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.47, 0.62, 1.7],
    ],
  },
  {
    art: "11-outside",
    at: [12, "but", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.45, 0.6, 1.6],
    ],
  },
  {
    art: "10-alone",
    at: [13, "lest", -0.3],
    tone: "evening",
    cam: [
      [0, 0.47, 0.62, 1.9],
      [1, 0.52, 0.52, 1.3],
    ],
  },
  // What it means.
  {
    art: "03-sower",
    at: [16],
    tone: "field",
    round: SOWS,
    cam: [
      [0, 0.4, 0.4, 1.6],
      [1, 0.5, 0.42, 1.4],
    ],
  },
  {
    art: "04-wayside",
    at: [17],
    tone: "field",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.52, 0.62, 1.6],
    ],
  },
  {
    art: "13-snatch",
    at: [17, "Satan", -0.3],
    tone: "shadow",
    cut: INKED,
    cam: [
      [0, 0.5, 0.45, 1.15],
      [1, 0.58, 0.6, 1.5],
    ],
  },
  {
    art: "05-stony",
    at: [18],
    tone: "field",
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.3, 0.4, 1.7],
    ],
  },
  {
    art: "05-stony-2",
    at: [19, "afterward", -0.3],
    tone: "scorch",
    rays: [0.52, 0.22, 0.2, 0],
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.6, 0.6, 1.8],
    ],
  },
  {
    art: "06-thorns",
    at: [20],
    tone: "thorns",
    poses: [[[21, "entering", -0.2], "06-thorns-2"]],
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.45, 0.62, 1.5],
    ],
  },
  {
    art: "07-good",
    at: [22],
    tone: "harvest",
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.4, 0.45, 1.4],
    ],
    spots: [[WIND, 0.5, 0.45, 0.9, 0.4, 0.012, 0.9]],
  },
  {
    art: "08-ears",
    at: [22, "some", -0.3],
    tone: "harvest",
    cam: [
      [0, 0.27, 0.45, 1.8],
      [0.45, 0.4, 0.42, 1.8],
      [1, 0.66, 0.42, 1.6],
    ],
  },
  // The candle.
  {
    art: "15-candle",
    at: [23],
    tone: "room",
    cam: [
      [0, 0.55, 0.45, 1.2],
      [1, 0.4, 0.6, 1.5],
    ],
  },
  {
    art: "15-candle-2",
    at: [24, "and", -0.2],
    tone: "lit",
    rays: [0.57, 0.17, 0.16, 1],
    cam: [
      [0, 0.57, 0.3, 1.8],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  {
    art: "01-shore",
    at: [26],
    tone: "shore",
    cam: [
      [0, 0.3, 0.6, 1.9],
      [1, 0.55, 0.5, 1.6],
    ],
  },
  // The measure.
  {
    art: "16-measure",
    at: [28, "with", -0.3],
    tone: "harvest",
    cam: [
      [0, 0.4, 0.38, 1.5],
      [1, 0.52, 0.55, 1.1],
    ],
  },
  {
    art: "04-wayside-2",
    at: [29, "and", -0.3],
    tone: "thorns",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.42, 0.62, 1.6],
    ],
  },
  // The seed that grows by itself.
  {
    art: "17-cast",
    at: [30],
    tone: "field",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.42, 0.48, 1.4],
    ],
  },
  {
    art: "18-night",
    at: [31, null, 0.2],
    tone: "night",
    cam: [
      [0, 0.4, 0.35, 1.3],
      [1, 0.45, 0.45, 1.2],
    ],
  },
  {
    art: "18-day",
    at: [32, "rise", -0.2],
    tone: "field",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.69, 1.6],
    ],
  },
  {
    art: "19-blade",
    at: [33],
    tone: "field",
    poses: [
      [[33, "then", -0.1], "19-ear"],
      [[33, "after", -0.1], "19-corn"],
    ],
    cam: [
      [0, 0.5, 0.66, 1.5],
      [0.3, 0.5, 0.45, 1.2],
      [1, 0.52, 0.42, 1.3],
    ],
  },
  {
    art: "07-good",
    at: [34],
    tone: "harvest",
    cam: [
      [0, 0.45, 0.45, 1.4],
      [1, 0.52, 0.45, 1.4],
    ],
    spots: [[WIND, 0.5, 0.45, 0.9, 0.4, 0.012, 0.9]],
  },
  {
    art: "20-sickle",
    at: [34, "immediately", -0.3],
    tone: "harvest",
    cam: [
      [0, 0.6, 0.45, 1.5],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  // The mustard seed.
  {
    art: "02-boat",
    at: [35],
    tone: "shore",
    cam: [
      [0, 0.66, 0.38, 1.8],
      [1, 0.48, 0.48, 1.2],
    ],
  },
  {
    art: "21-mustard",
    at: [37],
    tone: "field",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.485, 0.55, 2.4],
    ],
  },
  {
    art: "22-tree",
    at: [38, "groweth", -0.3],
    tone: "field",
    poses: [[[38, "fowls", -0.3], "22-tree-2"]],
    cam: [
      [0, 0.47, 0.66, 1.9],
      [0.55, 0.5, 0.45, 1.0],
      [1, 0.5, 0.38, 1.35],
    ],
    spots: [[SWAY, 0.5, 0.35, 0.9, 0.5, 0.006, 0.6]],
  },
  // As they were able to hear it.
  {
    art: "01-shore",
    at: [39],
    tone: "evening",
    cam: [
      [0, 0.66, 0.42, 1.7],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  {
    art: "10-alone",
    at: [40, "and", -0.3],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.25],
      [1, 0.47, 0.62, 1.7],
    ],
  },
  // The other side.
  {
    art: "23-evening",
    at: [41],
    tone: "dusk",
    cam: [
      [0, 0.35, 0.55, 1.4],
      [1, 0.62, 0.45, 1.3],
    ],
  },
  {
    art: "24-setout",
    at: [43],
    tone: "dusk",
    cam: [
      [0, 0.4, 0.55, 1.5],
      [1, 0.58, 0.42, 1.3],
    ],
    spots: [[SWAY, 0.5, 0.55, 0.9, 0.2, 0.006, 0.8]],
  },
  // The storm.
  {
    art: "25-storm-2",
    at: [44],
    tone: "storm",
    cut: INKED,
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.45, 0.55, 1.3],
    ],
    bits: RAIN,
  },
  {
    art: "25-storm",
    at: [44, "waves", -0.2],
    tone: "storm",
    cam: [
      [0, 0.6, 0.5, 1.4],
      [1, 0.5, 0.5, 1.1],
    ],
    bits: DOWNPOUR,
  },
  {
    art: "26-asleep",
    at: [45],
    tone: "storm",
    cam: [
      [0, 0.6, 0.5, 1.0],
      [1, 0.45, 0.55, 1.4],
    ],
    bits: RAIN,
  },
  {
    art: "25-storm",
    at: [46],
    tone: "storm",
    cam: [
      [0, 0.55, 0.5, 1.5],
      [1, 0.5, 0.5, 1.15],
    ],
    bits: DOWNPOUR,
  },
  {
    art: "27-arose",
    at: [47],
    tone: "storm",
    cam: [
      [0, 0.48, 0.55, 1.5],
      [1, 0.55, 0.42, 1.1],
    ],
    spots: [[WIND, 0.5, 0.45, 0.4, 0.4, 0.015, 1.4]],
    bits: DOWNPOUR,
  },
  // A great calm.
  {
    art: "28-calm",
    at: [48, null, 0.4],
    tone: "calm",
    cam: [
      [0, 0.5, 0.42, 1.0],
      [1, 0.47, 0.5, 1.6],
    ],
  },
  {
    art: "29-fear",
    at: [52],
    tone: "calm",
    cam: [
      [0, 0.5, 0.62, 1.5],
      [1, 0.5, 0.42, 1.2],
    ],
  },
  {
    art: "28-calm",
    at: [53, "that", -0.3],
    tone: "calm",
    cam: [
      [0, 0.47, 0.5, 1.5],
      [1, 0.5, 0.42, 1.0],
    ],
  },
];

// The quiet before a line, where it is not the usual.
const HOLD: Record<number, number> = {
  0: 6,
  2: 1.2,
  4: 1.4,
  6: 1.4,
  7: 1.4,
  8: 2.2,
  10: 2.6,
  14: 1.4,
  16: 2,
  17: 1.6,
  18: 1.4,
  20: 1.4,
  22: 1.4,
  23: 2.6,
  26: 2,
  27: 1.6,
  30: 2.4,
  32: 2.2,
  33: 1.2,
  34: 1.4,
  35: 2.4,
  37: 1.2,
  39: 2.6,
  41: 2.8,
  43: 1.8,
  44: 3,
  45: 1.2,
  47: 1.6,
  48: 1.3,
  49: 2.8,
  50: 2.2,
  52: 2,
};
const AFTER = 12;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  sea: [
    [0, 0.7],
    [5, 0.7],
    [[0], 0.5],
    [[2], 0.5],
    [[2, "Behold", 0.4], 0.1],
    [[7, null, 0.4], 0.1],
    [[8], 0.5],
    [[9, null, 0.4], 0.5],
    [[10], 0.2],
    [[15, null, 0.4], 0.2],
    [[16], 0.06],
    [[25, null, 0.4], 0.06],
    [[26], 0.5],
    [[28, "with", -0.3], 0.5],
    [[28, "with", 0.5], 0.08],
    [[34, null, 0.4], 0.08],
    [[35], 0.5],
    [[36, null, 0.4], 0.5],
    [[37], 0.08],
    [[38, null, 0.4], 0.08],
    [[39], 0.5],
    [[43], 0.6],
    [[43, null, 1.4], 1],
    [[44], 0.68],
    [[48, null, 0], 0.68],
    [[48, null, 0.9], 0.12],
    [[53, null, 6], 0.2],
  ],
  green: [
    [[2, "Behold", -0.3], 0],
    [[3], 0.6],
    [[4], 0.25],
    [[6], 0.2],
    [[7], 0.6],
    [[7, null, 0.4], 0.6],
    [[8], 0],
    [[15, null, 0.4], 0],
    [[16], 0.5],
    [[17, "Satan", -0.3], 0.5],
    [[17, "Satan", 0.3], 0.1],
    [[20], 0.15],
    [[22], 0.6],
    [[22, null, 0.4], 0.6],
    [[23], 0],
    [[28, "with", -0.3], 0],
    [[28, "with", 0.5], 0.35],
    [[29, "and", 0], 0.15],
    [[30], 0.55],
    [[31, null, 0.2], 0.2],
    [[32, "rise", 0.4], 0.6],
    [[34, null, 0.4], 0.6],
    [[35], 0],
    [[36, null, 0.4], 0],
    [[37], 0.5],
    [[38, null, 0.4], 0.6],
    [[39], 0],
  ],
  dry: [
    [[3, null, 0.4], 0],
    [[4], 0.4],
    [[5], 0.6],
    [[5, null, 0.4], 0.6],
    [[6], 0],
    [[17, null, 0.4], 0],
    [[18], 0.35],
    [[19, "afterward", 0], 0.6],
    [[19, null, 0.4], 0.6],
    [[20], 0],
  ],
  unease: [
    [[5, null, 0.4], 0],
    [[6], 0.3],
    [[6, null, 0.3], 0.3],
    [[7], 0],
    [[17, "Satan", -0.6], 0],
    [[17, "Satan", 0], 0.45],
    [[17, null, 0.3], 0.45],
    [[18], 0],
    [[19, null, 0.4], 0],
    [[20], 0.25],
    [[21, null, 0.3], 0.4],
    [[22], 0],
    [[29, "and", -0.3], 0],
    [[29, "and", 0.4], 0.3],
    [[29, null, 0.4], 0.3],
    [[30], 0],
  ],
  dusk: [
    [[9, null, 0.4], 0],
    [[10], 0.5],
    [[15, null, 0.4], 0.5],
    [[16], 0],
    [[38, null, 0.4], 0],
    [[39], 0.3],
    [[41], 0.5],
    [[43, null, 0.4], 0.5],
    [[44], 0],
  ],
  night: [
    [[22, null, 0.4], 0],
    [[23], 0.45],
    [[25, null, 0.4], 0.45],
    [[26], 0],
    [[31, null, 0], 0],
    [[31, null, 0.8], 0.5],
    [[32, "rise", -0.2], 0.5],
    [[32, "rise", 0.6], 0],
    [[48, null, 0.3], 0],
    [[48, null, 1.4], 0.45],
    [[53, null, 6], 0.45],
  ],
  rain: [
    [[43, null, 0.6], 0],
    [[43, null, 1.6], 0.8],
    [[44], 0.5],
    [[48, null, 0], 0.5],
    [[48, null, 0.8], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["crowd", 2.6, 0.3, -0.2],
  ["splash", [0, "entered", 0], 0.25, 0.2],
  ["crowd", [1], 0.2, 0.2],
  ["steps", [2, "sower", -0.2], 0.3, -0.1],
  ["wings", [3, "fowls", -0.3], 0.45, 0.2],
  ["caw", [3, "devoured", -0.1], 0.3, 0.3],
  ["grow", [4, "immediately", -0.2], 0.35, 0],
  ["gust", [5, "withered", -0.4], 0.3, 0],
  ["grow", [6, "grew", -0.2], 0.3, 0],
  ["lyre-day", [7, "some", -0.4], 0.4, 0],
  ["crowd", [8], 0.25, 0],
  ["steps", [12, "but", -0.2], 0.25, 0.2],
  ["steps", [16], 0.25, -0.1],
  ["wings", [17, "Satan", -0.4], 0.5, 0],
  ["caw", [17, "taketh", -0.2], 0.45, 0.2],
  ["grow", [18, "immediately", -0.2], 0.3, 0],
  ["gust", [19, "afterward", -0.3], 0.3, 0],
  ["grow", [21, "entering", -0.3], 0.3, 0],
  ["lyre-day", [22, "some", -0.4], 0.4, 0],
  ["light", [24, "and", -1.2], 0.3, 0],
  ["crowd", [26], 0.25, 0],
  ["steps", [31, "cast", -0.2], 0.25, 0],
  ["stars", [31, null, 0.4], 0.3, 0],
  ["grow", [32, "seed", -0.2], 0.35, 0],
  ["grow", [33, "first", -0.2], 0.3, 0],
  ["hoe2", [34, "sickle", -0.3], 0.4, 0.1],
  ["hoe3", [34, "because", 0.2], 0.3, -0.1],
  ["crowd", [35], 0.25, 0],
  ["grow", [38, "groweth", -0.3], 0.45, 0],
  ["wings", [38, "fowls", -0.3], 0.45, 0.2],
  ["wings", [38, "lodge", 0], 0.3, -0.2],
  ["crowd", [39], 0.25, 0],
  ["splash", [43, "took", 0], 0.3, 0.1],
  ["creak", [43, "also", -0.2], 0.3, -0.2],
  ["gust", [43, null, 0.9], 0.6, 0],
  ["thunder", [44, null, 0.1], 0.6, 0.2],
  ["splash", [44, "waves", 0], 0.3, -0.2],
  ["creak", [44, "full", -0.2], 0.35, 0],
  ["thunder-far", [45, "asleep", 0], 0.22, -0.3],
  ["creak", [45, "awake", -0.2], 0.3, 0.2],
  ["thunder", [46, null, 0.1], 0.7, 0],
  ["gust", [47, "rebuked", -0.3], 0.3, 0],
  ["light", [48, null, 0.2], 0.35, 0],
  ["stars", [49, "calm", 0], 0.3, 0],
  ["lyre-day", [49, null, 0.8], 0.4, 0],
  ["creak", [52], 0.25, 0.1],
  ["lyre-end", [53, null, 0.8], 0.9, 0],
];

export const MARK_4: Story = {
  folder: "mark-4",
  cover: "03-sower",
  lines,
  tones: TONES,
  god: TONES.shore,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
