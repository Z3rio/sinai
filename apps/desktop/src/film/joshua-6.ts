// Joshua 6 in pictures and sounds, on the words of the King James Version: Jericho shut up, the
// LORD's word to Joshua, the ark and the seven horns carried round the city in silence for six
// days and seven times on the seventh, the shout, the wall fallen, and Rahab and her father's
// house brought out alive. God is not shown, only light. The ark is a covered shape on its poles.
// The wall falls far off, and what is done in the city is not shown.

import type { At, Scene, Single, Story } from "./film";
import lines from "./joshua-6.json";
import { oklch, type Tone } from "./press";

// The second colour is scarlet, and only ever the cord in the window of the house on the wall
// (Joshua 2:18): the sign that was sworn to Rahab.
const CORD = oklch(0.57, 0.2, 27);

const TONES = {
  plain: { paper: oklch(0.93, 0.055, 86), ink: oklch(0.24, 0.045, 58), ember: CORD, dusk: 0 },
  // While the LORD speaks.
  holy: { paper: oklch(0.975, 0.06, 92), ink: oklch(0.23, 0.045, 55), ember: CORD, dusk: 0 },
  dawn: { paper: oklch(0.9, 0.06, 62), ink: oklch(0.21, 0.045, 30), ember: CORD, dusk: 0.22 },
  camp: { paper: oklch(0.9, 0.05, 82), ink: oklch(0.22, 0.045, 48), ember: CORD, dusk: 0.1 },
  night: { paper: oklch(0.76, 0.045, 262), ink: oklch(0.15, 0.04, 268), ember: CORD, dusk: 0.5 },
  // What is remembered: the roof and the flax.
  memory: { paper: oklch(0.8, 0.045, 250), ink: oklch(0.17, 0.04, 262), ember: CORD, dusk: 0.45 },
  // The wall fallen: dust over everything.
  dust: { paper: oklch(0.88, 0.04, 75), ink: oklch(0.26, 0.035, 55), ember: CORD, dusk: 0.2 },
  smoke: { paper: oklch(0.84, 0.06, 55), ink: oklch(0.17, 0.035, 30), ember: CORD, dusk: 0.4 },
  evening: { paper: oklch(0.86, 0.07, 62), ink: oklch(0.2, 0.045, 28), ember: CORD, dusk: 0.3 },
  // Years after, in Israel, at evening.
  home: { paper: oklch(0.9, 0.06, 92), ink: oklch(0.24, 0.05, 150), ember: CORD, dusk: 0.2 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Jericho, straitly shut up.
  {
    art: "01-jericho",
    at: 0,
    tone: "plain",
    cam: [
      [0, 0.5, 0.48, 1],
      [1, 0.52, 0.5, 1.35],
    ],
  },
  {
    art: "02-gate",
    at: [0, "none", -0.3],
    tone: "plain",
    cam: [
      [0, 0.55, 0.5, 1.05],
      [1, 0.56, 0.52, 1.4],
    ],
  },
  // The LORD speaks to Joshua.
  {
    art: "03-joshua",
    at: [1],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.42, 0.55, 1.5],
    ],
  },
  // What he tells of: the going round, the horns, the shout.
  {
    art: "04-compass",
    at: [3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.5, 1.25],
    ],
    told: true,
  },
  {
    art: "05-trumpets",
    at: [4],
    tone: "plain",
    cam: [
      [0, 0.6, 0.38, 1.5],
      [1, 0.55, 0.45, 1.1],
    ],
    told: true,
  },
  {
    art: "04-compass",
    at: [4, "seventh", -0.6],
    tone: "plain",
    cam: [
      [0, 0.3, 0.55, 1.5],
      [1, 0.7, 0.6, 1.5],
    ],
    told: true,
  },
  {
    art: "06-blast",
    at: [4, "blow", -0.9],
    tone: "plain",
    cam: [
      [0, 0.4, 0.45, 1.1],
      [1, 0.45, 0.35, 1.4],
    ],
    told: true,
  },
  {
    art: "07-shout",
    at: [5, "all", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.55, 0.4, 1.4],
    ],
    told: true,
  },
  // The wall still stands.
  {
    art: "03-joshua",
    at: [5, "wall", -0.6],
    tone: "dawn",
    cam: [
      [0, 0.45, 0.6, 1.5],
      [1, 0.68, 0.6, 1.6],
    ],
  },
  // Joshua calls the priests and the people.
  {
    art: "08-called",
    at: [6],
    tone: "camp",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.58, 0.55, 1.4],
    ],
  },
  {
    art: "09-takeup",
    at: [7],
    tone: "camp",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.48, 0.4, 1.4],
    ],
  },
  {
    art: "05-trumpets",
    at: [7, "seven", -0.5],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.6, 0.38, 1.6],
    ],
  },
  {
    art: "10-people",
    at: [8],
    tone: "plain",
    cam: [
      [0, 0.24, 0.45, 1.3],
      [1, 0.68, 0.42, 1.2],
    ],
  },
  {
    art: "11-armed",
    at: [9, "armed", -0.9],
    tone: "plain",
    cam: [
      [0, 0.3, 0.55, 1.1],
      [1, 0.55, 0.6, 1.4],
    ],
  },
  // The first day.
  {
    art: "05-trumpets",
    at: [10, "seven", -0.6],
    tone: "plain",
    cam: [
      [0, 0.45, 0.38, 1.6],
      [1, 0.75, 0.36, 1.6],
    ],
  },
  {
    art: "06-blast",
    at: [10, "blew", -0.3],
    tone: "plain",
    cam: [
      [0, 0.45, 0.35, 1.5],
      [1, 0.55, 0.45, 1.1],
    ],
  },
  {
    art: "12-ark",
    at: [10, "ark", -0.6],
    tone: "plain",
    cam: [
      [0, 0.7, 0.48, 1.5],
      [1, 0.5, 0.5, 1.15],
    ],
  },
  {
    art: "11-armed",
    at: [11],
    tone: "plain",
    cam: [
      [0, 0.6, 0.6, 1.5],
      [1, 0.4, 0.52, 1.1],
    ],
  },
  {
    art: "12-ark",
    at: [11, "rereward", -0.6],
    tone: "plain",
    cam: [
      [0, 0.48, 0.48, 1.5],
      [1, 0.4, 0.55, 1.05],
    ],
  },
  {
    art: "06-blast",
    at: [11, "going", -0.8],
    tone: "plain",
    cam: [
      [0, 0.6, 0.55, 1.4],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  // Not a word.
  {
    art: "13-silence",
    at: [12],
    tone: "plain",
    cam: [
      [0, 0.3, 0.52, 1.15],
      [1, 0.62, 0.45, 1.45],
    ],
  },
  {
    art: "04-compass",
    at: [14],
    tone: "plain",
    cam: [
      [0, 0.72, 0.7, 1.7],
      [1, 0.5, 0.5, 1.05],
    ],
  },
  {
    art: "14-camp",
    at: [14, "came", -0.6],
    tone: "night",
    cam: [
      [0, 0.55, 0.65, 1.4],
      [1, 0.5, 0.45, 1.05],
    ],
  },
  // The second day, and so six days.
  {
    art: "15-early",
    at: [15],
    tone: "dawn",
    cam: [
      [0, 0.35, 0.35, 1.3],
      [1, 0.42, 0.6, 1.3],
    ],
  },
  {
    art: "09-takeup",
    at: [15, "priests", -0.6],
    tone: "dawn",
    cam: [
      [0, 0.48, 0.38, 1.5],
      [1, 0.5, 0.48, 1.1],
    ],
  },
  {
    art: "05-trumpets",
    at: [16],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.58, 0.42, 1.4],
    ],
  },
  {
    art: "11-armed",
    at: [16, "armed", -0.6],
    tone: "plain",
    cam: [
      [0, 0.35, 0.5, 1.2],
      [1, 0.6, 0.6, 1.5],
    ],
  },
  {
    art: "12-ark",
    at: [16, "rereward", -0.6],
    tone: "plain",
    cam: [
      [0, 0.3, 0.55, 1.3],
      [1, 0.5, 0.5, 1.4],
    ],
  },
  {
    art: "06-blast",
    at: [16, "going", -0.8],
    tone: "plain",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.7, 0.5, 1.5],
    ],
  },
  {
    art: "16-fromwall",
    at: [17],
    tone: "plain",
    cam: [
      [0, 0.5, 0.6, 1.05],
      [1, 0.6, 0.45, 1.5],
    ],
  },
  {
    art: "14-camp",
    at: [17, "returned", -0.5],
    tone: "night",
    cam: [
      [0, 0.45, 0.45, 1.1],
      [1, 0.5, 0.68, 1.45],
    ],
  },
  {
    art: "04-compass",
    at: [17, "so", -0.3],
    tone: "plain",
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.7, 0.55, 1.5],
    ],
  },
  // The seventh day.
  {
    art: "15-early",
    at: [18],
    tone: "dawn",
    cam: [
      [0, 0.45, 0.55, 1.4],
      [1, 0.5, 0.45, 1.05],
    ],
  },
  {
    art: "13-silence",
    at: [18, "compassed", -0.5],
    tone: "plain",
    cam: [
      [0, 0.65, 0.5, 1.5],
      [1, 0.4, 0.5, 1.1],
    ],
  },
  {
    art: "04-compass",
    at: [18, "only", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.52, 0.48, 1.7],
    ],
  },
  {
    art: "12-ark",
    at: [19],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.48, 1.5],
    ],
  },
  {
    art: "06-blast",
    at: [19, "when", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.45, 1.15],
      [1, 0.45, 0.3, 1.6],
    ],
  },
  {
    art: "17-bid",
    at: [19, "Joshua", -0.4],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.58, 0.45, 1.3],
    ],
  },
  // Shout.
  {
    art: "17-bid",
    at: [20],
    tone: "plain",
    cam: [
      [0, 0.6, 0.4, 1.3],
      [1, 0.66, 0.25, 1.7],
    ],
  },
  {
    art: "01-jericho",
    at: [21],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.68, 0.47, 1.7],
    ],
  },
  // Only Rahab shall live.
  {
    art: "18-window",
    at: [21, "only", -0.4],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.42, 1.5],
    ],
  },
  {
    art: "19-hid",
    at: [21, "because", -0.3],
    tone: "memory",
    cam: [
      [0, 0.35, 0.65, 1.4],
      [1, 0.65, 0.5, 1.2],
    ],
  },
  {
    art: "10-people",
    at: [22],
    tone: "plain",
    cam: [
      [0, 0.65, 0.6, 1.5],
      [1, 0.45, 0.5, 1.1],
    ],
  },
  {
    art: "20-vessels",
    at: [23],
    tone: "camp",
    cam: [
      [0, 0.35, 0.55, 1.4],
      [1, 0.65, 0.6, 1.4],
    ],
  },
  // The shout, and the wall.
  {
    art: "07-shout",
    at: [24],
    tone: "plain",
    cam: [
      [0, 0.5, 0.55, 1.3],
      [1, 0.5, 0.45, 1.05],
    ],
  },
  {
    art: "06-blast",
    at: [24, "blew", -0.2],
    tone: "plain",
    cam: [
      [0, 0.45, 0.3, 1.6],
      [1, 0.5, 0.4, 1.2],
    ],
  },
  {
    art: "07-shout",
    at: [24, "great", -1.9],
    tone: "plain",
    cam: [
      [0, 0.45, 0.45, 1.2],
      [1, 0.6, 0.32, 1.8],
    ],
  },
  {
    art: "21-fall",
    at: [24, "wall", -0.8],
    tone: "dust",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.52, 0.42, 1.25],
    ],
  },
  {
    art: "22-wentup",
    at: [24, "went", -0.2],
    tone: "dust",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.55, 0.45, 1.25],
    ],
  },
  {
    art: "23-after",
    at: [25],
    tone: "dust",
    cam: [
      [0, 0.35, 0.65, 1.3],
      [1, 0.5, 0.5, 1],
    ],
  },
  // Rahab and her father's house.
  {
    art: "24-twomen",
    at: [26],
    tone: "dust",
    cam: [
      [0, 0.35, 0.5, 1.1],
      [1, 0.65, 0.4, 1.5],
    ],
  },
  {
    art: "18-window",
    at: [27, "sware", -0.6],
    tone: "dust",
    cam: [
      [0, 0.5, 0.62, 1.7],
      [1, 0.5, 0.38, 1.5],
    ],
  },
  {
    art: "25-broughtout",
    at: [28, "brought", -0.5],
    tone: "dust",
    cam: [
      [0, 0.2, 0.55, 1.15],
      [1, 0.64, 0.58, 1.6],
    ],
  },
  {
    art: "26-without",
    at: [28, "left", -0.5],
    tone: "evening",
    cam: [
      [0, 0.45, 0.6, 1.3],
      [1, 0.6, 0.5, 1.05],
    ],
  },
  {
    art: "27-burnt",
    at: [29],
    tone: "smoke",
    cam: [
      [0, 0.45, 0.55, 1],
      [1, 0.6, 0.4, 1.25],
    ],
  },
  {
    art: "20-vessels",
    at: [29, "only", -0.3],
    tone: "camp",
    cam: [
      [0, 0.55, 0.55, 1.5],
      [1, 0.5, 0.5, 1.05],
    ],
  },
  {
    art: "26-without",
    at: [30],
    tone: "evening",
    cam: [
      [0, 0.6, 0.5, 1.1],
      [1, 0.45, 0.55, 1.45],
    ],
  },
  // Unto this day.
  {
    art: "28-dwelleth",
    at: [30, "dwelleth", -1.0],
    tone: "home",
    cam: [
      [0, 0.35, 0.6, 1.3],
      [1, 0.62, 0.5, 1.3],
    ],
  },
  {
    art: "19-hid",
    at: [30, "because", -0.3],
    tone: "memory",
    cam: [
      [0, 0.7, 0.45, 1.5],
      [1, 0.5, 0.5, 1.05],
    ],
  },
  // The oath over the ruin.
  {
    art: "29-adjured",
    at: [31],
    tone: "smoke",
    cam: [
      [0, 0.36, 0.42, 1],
      [1, 0.46, 0.38, 1.15],
    ],
  },
  {
    art: "30-ruin",
    at: [32, "lay", -0.8],
    tone: "smoke",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.6, 0.7, 1.5],
    ],
  },
  // The LORD was with Joshua.
  {
    art: "31-fame",
    at: [33],
    tone: "plain",
    cam: [
      [0, 0.32, 0.72, 1.6],
      [1, 0.5, 0.5, 1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 2.6,
  2: 1.2,
  3: 1.2,
  4: 1.2,
  5: 1.4,
  6: 2.6,
  8: 1.6,
  10: 2.2,
  11: 1.2,
  12: 1.6,
  14: 1.8,
  15: 2.8,
  16: 1.4,
  17: 2,
  18: 2.8,
  19: 1.8,
  20: 1,
  21: 1.4,
  22: 1.2,
  23: 1.2,
  24: 2.8,
  25: 2.6,
  26: 2.2,
  28: 1.6,
  29: 2.6,
  30: 2.2,
  31: 2.4,
  33: 2.8,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The wind over the plain.
  dry: [
    [0, 0.45],
    [5, 0.45],
    [[0], 0.3],
    [[0, null, 0.3], 0.3],
    [[1], 0.12],
    [[5, null, 0.3], 0.12],
    [[6], 0.3],
    [[14, "came", -0.3], 0.3],
    [[14, "came", 0.6], 0],
    [[15, "priests", -0.3], 0],
    [[16], 0.3],
    [[17, "returned", -0.3], 0.3],
    [[17, "returned", 0.6], 0],
    [[17, "so", 0], 0.3],
    [[17, null, 0.3], 0.3],
    [[18], 0.1],
    [[18, "compassed", 0], 0.3],
    [[20, null, 0.3], 0.3],
    [[21, "because", 0], 0.05],
    [[22], 0.3],
    [[24, "wall", -0.3], 0.3],
    [[24, "wall", 0.5], 0.1],
    [[25, null, 0.3], 0.1],
    [[26], 0.3],
    [[28, "left", -0.3], 0.3],
    [[28, "left", 0.6], 0],
    [[31], 0],
    [[31, null, 0.3], 0.25],
    [[33], 0.2],
    [[33, null, 10], 0.1],
  ],
  // The city shut up, and the city fallen.
  unease: [
    [0, 0.3],
    [[0, null, 0.3], 0.3],
    [[1], 0],
    [[24, "wall", 0], 0],
    [[24, "went", 0], 0.3],
    [[25, null, 0.3], 0.3],
    [[26], 0.1],
    [[27, null, 0.3], 0.1],
    [[28], 0],
    [[30, null, 0.6], 0],
    [[31], 0.25],
    [[32, null, 0.3], 0.25],
    [[33], 0],
  ],
  // Many feet going round.
  road: [
    [[9, "armed", -0.3], 0],
    [[9, "armed", 0.6], 0.25],
    [[13, null, 0.3], 0.25],
    [[14], 0.2],
    [[14, "came", 0], 0],
    [[15, null, 0.6], 0],
    [[16], 0.25],
    [[17, "returned", 0], 0],
    [[17, "so", -0.3], 0],
    [[17, "so", 0.4], 0.2],
    [[17, null, 0.3], 0.2],
    [[18], 0],
    [[18, "compassed", -0.3], 0],
    [[18, "compassed", 0.5], 0.25],
    [[19, "Joshua", -0.3], 0.25],
    [[19, "Joshua", 0.4], 0],
  ],
  night: [
    [[14, "came", -0.3], 0],
    [[14, "came", 0.6], 0.35],
    [[14, null, 0.4], 0.35],
    [[15], 0.1],
    [[15, "priests", 0], 0],
    [[17, "returned", -0.3], 0],
    [[17, "returned", 0.5], 0.3],
    [[17, "so", 0], 0],
    [[21, "because", -0.3], 0],
    [[21, "because", 0.5], 0.3],
    [[21, null, 0.3], 0.3],
    [[22], 0],
    [[30, "because", -0.3], 0],
    [[30, "because", 0.5], 0.3],
    [[30, null, 0.3], 0.3],
    [[31], 0],
  ],
  // The city burnt, far off.
  fire: [
    [[28, null, 0.6], 0],
    [[29], 0.25],
    [[29, "only", 0], 0.08],
    [[29, null, 0.3], 0.08],
    [[30], 0],
  ],
  dusk: [
    [[28, "left", -0.3], 0],
    [[28, "left", 0.6], 0.3],
    [[28, null, 0.3], 0.3],
    [[29], 0.1],
    [[29, null, 0.6], 0.1],
    [[30], 0.3],
    [[30, "dwelleth", 0], 0],
  ],
  green: [
    [[30, "dwelleth", -0.3], 0],
    [[30, "dwelleth", 0.6], 0.3],
    [[30, "because", 0], 0],
    [[32, null, 0.6], 0],
    [[33], 0.3],
    [[33, null, 10], 0.25],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["shut", [0, "none", -0.3], 0.35, 0],
  ["light", [1, "LORD", -0.3], 0.35, 0],
  ["steps", [3, "compass", -0.2], 0.25, 0],
  ["horn", [4, "trumpets", -0.3], 0.2, 0.3],
  ["horn", [5, "blast", -0.3], 0.25, 0],
  ["crowd", [5, "shout", -0.2], 0.2, 0],
  ["thunder-far", [5, "fall", -0.3], 0.25, 0],
  ["steps", [6, "called", -0.2], 0.25, 0],
  ["creak", [7, "ark", -0.2], 0.3, 0],
  ["haste", [9], 0.25, 0],
  ["horn", [10, "blew", -0.2], 0.35, 0.2],
  ["steps", [11], 0.3, -0.2],
  ["horn", [11, "blowing", -0.3], 0.3, 0.3],
  ["stars", [14, "lodged", -0.3], 0.3, 0],
  ["rise", [15, "rose", -0.3], 0.3, 0],
  ["horn", [16, "blew", -0.2], 0.35, -0.2],
  ["steps", [16, "armed", -0.2], 0.3, 0.2],
  ["horn", [16, "blowing", -0.3], 0.3, 0.3],
  ["steps", [17, "compassed", -0.2], 0.3, 0],
  ["rise", [18, "dawning", -0.3], 0.3, 0],
  ["steps", [18, "compassed", -0.2], 0.3, 0],
  ["horn", [19, "blew", -0.3], 0.4, 0],
  ["lyre-dark", [21, "accursed", -0.3], 0.3, 0],
  ["lyre-day", [21, "Rahab", -0.3], 0.3, 0],
  ["pluck", [23, "silver", -0.1], 0.3, 0.2],
  ["crowd", [24, "shouted", -0.2], 0.4, 0],
  ["horn", [24, "blew", -0.3], 0.45, 0],
  ["horn", [24, "sound", -0.3], 0.45, 0.3],
  ["crowd", [24, "great", -0.3], 0.5, 0],
  ["thunder", [24, "wall", -0.2], 0.55, 0],
  ["thunder-far", [24, "flat", 0.3], 0.4, -0.3],
  ["steps", [24, "went", -0.2], 0.3, 0],
  ["lyre-dark", [25, "utterly", -0.3], 0.3, 0],
  ["haste", [27], 0.25, 0],
  ["steps", [28, "went", -0.2], 0.3, 0],
  ["lyre-day", [28, "brought", -0.3], 0.3, 0],
  ["gust", [29, "burnt", -0.3], 0.3, 0],
  ["pluck", [29, "silver", -0.1], 0.3, 0.2],
  ["lyre-day", [30, "saved", -0.3], 0.35, 0],
  ["lyre-dark", [32], 0.3, 0],
  ["light", [33, "LORD", -0.3], 0.3, 0],
  ["lyre-end", [33, null, 0.8], 0.9, 0],
];

export const JOSHUA_6: Story = {
  folder: "joshua-6",
  cover: "05-trumpets",
  lines,
  tones: TONES,
  god: TONES.holy,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
