// Genesis 8 in pictures and sounds, on the words of the King James Version: the waters go down, the
// dove comes back with a leaf, and Noah builds an altar on the dry ground. It begins where Genesis 7
// ends, with the ark alone on the water. God is not shown: a wind, and a light over the altar.

import { type At, BURN, LIGHT, type Scene, type Single, type Story, SWAY, WIND } from "./film";
import lines from "./genesis-8.json";
import { oklch, type Tone } from "./press";

// The second colour is the light in the ark, then what grows again, then the fire on the altar.
const LAMP = oklch(0.8, 0.16, 75);
const LEAF = oklch(0.62, 0.17, 142);
const FIRE = oklch(0.66, 0.2, 40);

const TONES = {
  still: {
    paper: oklch(0.82, 0.03, 240),
    ink: oklch(0.14, 0.045, 262),
    ember: LAMP,
    dusk: 0.5,
  },
  within: {
    paper: oklch(0.9, 0.075, 78),
    ink: oklch(0.14, 0.04, 275),
    ember: oklch(0.72, 0.19, 50),
    dusk: 0.4,
  },
  wind: {
    paper: oklch(0.86, 0.035, 235),
    ink: oklch(0.17, 0.05, 260),
    ember: LAMP,
    dusk: 0.3,
  },
  clearing: {
    paper: oklch(0.91, 0.035, 225),
    ink: oklch(0.2, 0.055, 255),
    ember: LAMP,
    dusk: 0.15,
  },
  day: {
    paper: oklch(0.95, 0.04, 95),
    ink: oklch(0.24, 0.06, 250),
    ember: LEAF,
    dusk: 0,
  },
  evening: {
    paper: oklch(0.89, 0.085, 60),
    ink: oklch(0.2, 0.06, 275),
    ember: LEAF,
    dusk: 0.3,
  },
  morning: {
    paper: oklch(0.955, 0.05, 100),
    ink: oklch(0.25, 0.065, 245),
    ember: LEAF,
    dusk: 0,
  },
  altar: {
    paper: oklch(0.94, 0.05, 85),
    ink: oklch(0.2, 0.06, 262),
    ember: FIRE,
    dusk: 0.1,
  },
  word: {
    paper: oklch(0.97, 0.06, 92),
    ink: oklch(0.24, 0.07, 255),
    ember: LAMP,
    dusk: 0,
  },
} satisfies Record<string, Tone>;

const FLIES = { arts: ["06-raven", "06-raven-2"], speed: 2.6 };

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // Remembered.
  {
    art: "genesis-7/19-alone",
    at: 0,
    tone: "still",
    cam: [
      [0, 0.5, 0.63, 1.35],
      [1, 0.53, 0.66, 1.9],
    ],
    spots: [[SWAY, 0.5, 0.82, 0.9, 0.14, 0.005, 0.7]],
  },
  {
    art: "genesis-7/20-within",
    at: [0],
    tone: "within",
    cam: [
      [0, 0.5, 0.68, 2.0],
      [0.5, 0.5, 0.5, 1.0],
      [1, 0.22, 0.45, 1.7],
    ],
  },
  {
    art: "01-wind",
    at: [0, "made", -0.4],
    tone: "wind",
    cam: [
      [0, 0.25, 0.3, 1.6],
      [1, 0.62, 0.62, 1.15],
    ],
    spots: [[WIND, 0.45, 0.4, 0.9, 0.5, 0.02, 1.4]],
    bits: [3, 0.05, 1.2, 0.16],
  },
  {
    art: "02-stopped",
    at: [1],
    tone: "clearing",
    cam: [
      [0, 0.28, 0.3, 1.6],
      [1, 0.62, 0.5, 1.0],
    ],
    spots: [[WIND, 0.3, 0.3, 0.5, 0.4, 0.012, 0.6]],
  },
  {
    art: "genesis-7/17-mountains",
    at: [2],
    tone: "clearing",
    cam: [
      [0, 0.5, 0.66, 1.7],
      [1, 0.52, 0.64, 2.3],
    ],
    spots: [[SWAY, 0.5, 0.65, 0.9, 0.3, 0.006, 0.8]],
  },
  {
    art: "03-ararat",
    at: [3],
    tone: "clearing",
    cam: [
      [0, 0.45, 0.55, 1.0],
      [1, 0.82, 0.45, 1.7],
    ],
  },
  {
    art: "04-tops",
    at: [4],
    tone: "day",
    cam: [
      [0, 0.82, 0.45, 1.7],
      [1, 0.42, 0.58, 1.1],
    ],
    rays: [0.93, 0.47, 0.08, 0],
  },
  // The raven and the dove.
  {
    art: "05-window",
    at: [5],
    tone: "day",
    cam: [
      [0, 0.4, 0.5, 1.2],
      [1, 0.72, 0.42, 1.7],
    ],
  },
  {
    art: "06-raven",
    at: [6],
    tone: "clearing",
    round: FLIES,
    cam: [
      [0, 0.35, 0.35, 1.5],
      [1, 0.55, 0.5, 1.0],
    ],
  },
  {
    art: "07-dove",
    at: [7],
    tone: "day",
    cam: [
      [0, 0.42, 0.6, 1.7],
      [1, 0.9, 0.38, 1.5],
    ],
  },
  {
    art: "08-norest",
    at: [8],
    tone: "clearing",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.5, 0.58, 1.8],
    ],
  },
  {
    art: "09-hand",
    at: [8, "then", -0.3],
    tone: "day",
    cam: [
      [0, 0.45, 0.45, 1.3],
      [1, 0.62, 0.58, 1.9],
    ],
  },
  {
    art: "05-window",
    at: [9],
    tone: "day",
    cam: [
      [0, 0.72, 0.4, 1.8],
      [1, 0.62, 0.48, 1.3],
    ],
  },
  {
    art: "07-dove",
    at: [9, "again", -0.3],
    tone: "day",
    cam: [
      [0, 0.9, 0.36, 1.8],
      [1, 0.82, 0.42, 1.3],
    ],
  },
  {
    art: "10-leaf",
    at: [10],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.85, 0.47, 1.9],
    ],
  },
  {
    art: "11-knew",
    at: [10, "so", -0.3],
    tone: "evening",
    cam: [
      [0, 0.62, 0.52, 2.0],
      [1, 0.46, 0.5, 1.1],
    ],
  },
  {
    art: "12-gone",
    at: [11],
    tone: "morning",
    cam: [
      [0, 0.75, 0.4, 1.9],
      [1, 0.56, 0.52, 1.0],
    ],
    rays: [0.97, 0.38, 0.06, 0],
  },
  // The dry ground.
  {
    art: "03-ararat",
    at: [12],
    tone: "morning",
    cam: [
      [0, 0.85, 0.42, 1.8],
      [1, 0.4, 0.6, 1.2],
    ],
  },
  {
    art: "13-covering",
    at: [12, "Noah", -0.3],
    tone: "morning",
    cam: [
      [0, 0.5, 0.58, 1.6],
      [1, 0.5, 0.45, 1.0],
    ],
  },
  {
    art: "14-dry",
    at: [13],
    tone: "morning",
    cam: [
      [0, 0.45, 0.72, 1.9],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  // Go forth.
  {
    art: "15-forth",
    at: [14],
    tone: "word",
    cut: LIGHT,
    cam: [
      [0, 0.3, 0.6, 1.5],
      [0.45, 0.72, 0.5, 1.8],
      [1, 0.6, 0.5, 1.0],
    ],
    rays: [0.75, 0.25, 0.1, 0],
  },
  {
    art: "genesis-7/20-within",
    at: [16],
    tone: "within",
    cam: [
      [0, 0.16, 0.4, 1.9],
      [0.5, 0.5, 0.3, 1.5],
      [1, 0.85, 0.4, 1.9],
    ],
  },
  {
    art: "12-gone",
    at: [16, "breed", -0.8],
    tone: "morning",
    cam: [
      [0, 0.42, 0.62, 1.7],
      [1, 0.58, 0.5, 1.0],
    ],
    rays: [0.97, 0.38, 0.06, 0],
  },
  {
    art: "16-family",
    at: [17],
    tone: "morning",
    cam: [
      [0, 0.78, 0.8, 2.6],
      [1, 0.55, 0.5, 1.0],
    ],
  },
  {
    art: "17-beasts",
    at: [18],
    tone: "morning",
    poses: [[[18, "after", 0], "17-beasts-2"]],
    cam: [
      [0, 0.3, 0.3, 1.5],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  // The altar.
  {
    art: "18-altar",
    at: [19],
    tone: "altar",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.5, 0.45, 1.7],
    ],
    spots: [
      [BURN, 0.49, 0.42, 0.07, 0.11, 0.03, 1.3],
      [WIND, 0.5, 0.2, 0.1, 0.36, 0.01, 0.5],
    ],
  },
  {
    art: "19-smoke",
    at: [20],
    tone: "altar",
    cam: [
      [0, 0.5, 0.72, 1.8],
      [1, 0.5, 0.42, 1.2],
    ],
    spots: [[WIND, 0.5, 0.66, 0.2, 0.45, 0.01, 0.5]],
    rays: [0.5, 0.2, 0.14, 0],
  },
  {
    art: "14-dry",
    at: [21, "neither", -0.3],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.42, 0.66, 1.9],
    ],
  },
  {
    art: "20-seasons",
    at: [22],
    tone: "morning",
    poses: [
      [[22, "harvest", -0.25], "20-seasons-2"],
      [[22, "winter", -0.3], "20-seasons-3"],
    ],
    cam: [
      [0, 0.62, 0.6, 1.5],
      [1, 0.52, 0.5, 1.0],
    ],
  },
  {
    art: "21-daynight",
    at: [22, "day", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.38, 1.9],
      [1, 0.5, 0.5, 1.0],
    ],
    rays: [0.17, 0.17, 0.08, 0],
  },
];

// The pause before a line, where it is not the usual one.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.6,
  3: 1.8,
  5: 2.2,
  6: 1.4,
  7: 1.6,
  9: 2.4,
  10: 1.8,
  11: 2.4,
  12: 2.6,
  14: 2.6,
  17: 2.4,
  18: 1.4,
  19: 2.6,
  20: 2,
  22: 1.6,
};
const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  sea: [
    [0, 0.6],
    [5, 0.6],
    [[0], 0.12],
    [[0, "made", -0.4], 0.12],
    [[0, "made", 0.4], 0.7],
    [[3], 0.55],
    [[4, null, 0], 0.5],
    [[5], 0.15],
    [[5, null, 0.4], 0.15],
    [[6], 0.5],
    [[8, "then", 0], 0.4],
    [[10], 0.3],
    [[10, "so", 0], 0.1],
    [[11], 0.3],
    [[12], 0.15],
    [[12, "Noah", 0], 0],
  ],
  hold: [
    [5, 0],
    [[0], 0.8],
    [[0, "made", -0.4], 0.8],
    [[0, "made", 0.4], 0],
    [[4, null, 0.4], 0],
    [[5], 0.55],
    [[5, null, 0.4], 0.55],
    [[6], 0],
    [[10, "so", -0.3], 0],
    [[10, "so", 0.5], 0.5],
    [[10, null, 0.6], 0.5],
    [[11], 0],
    [[15, null, 0], 0],
    [[16], 0.5],
    [[16, "breed", -0.8], 0.5],
    [[16, "breed", 0], 0],
  ],
  rain: [
    [0, 0.25],
    [5, 0.25],
    [[0], 0.06],
    [[0, "made", -0.4], 0.06],
    [[0, "made", 0.6], 0.3],
    [[1, "rain", 0], 0.2],
    [[1, null, 0.6], 0],
  ],
  green: [
    [[12, "Noah", -0.3], 0],
    [[13], 0.6],
    [[14], 0.3],
    [[15, null, 0], 0.3],
    [[16], 0],
    [[16, "breed", -0.8], 0],
    [[17], 0.75],
    [[18, null, 0], 0.75],
    [[19], 0.35],
    [[21, "neither", 0], 0.5],
    [[22], 0.8],
    [[22, null, 5], 0.8],
  ],
  fire: [
    [[18, null, 0.4], 0],
    [[19], 0.6],
    [[20], 0.4],
    [[21, "neither", -0.3], 0.3],
    [[21, "neither", 0.6], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["creak", 3.2, 0.3, 0.1],
  ["gust", [0, "made", -0.6], 0.5, 0],
  ["creak", [3, "rested", -0.2], 0.5, 0.2],
  ["rise", [4, "tops", -0.6], 0.4, 0],
  ["creak", [5, "opened", -0.2], 0.35, 0.2],
  ["wings", [6], 0.3, -0.2],
  ["caw", [6, "raven", 0.3], 0.5, -0.3],
  ["caw", [6, null, 0.1], 0.3, 0.4],
  ["wings", [7, "dove", -0.2], 0.45, 0.2],
  ["wings", [8, "then", -0.1], 0.3, 0],
  ["wings", [9, "again", 0], 0.4, 0.2],
  ["light", [10, "lo", -0.6], 0.35, 0],
  ["wings", [11, "sent", -0.2], 0.4, 0.2],
  ["lyre-day", [11, null, 0.6], 0.45, 0],
  ["creak", [12, "removed", -0.2], 0.35, 0],
  ["grow", [13, "earth", -0.4], 0.4, 0],
  ["light", [13, null, 1.2], 0.4, 0],
  ["herd", [16, "cattle", 0], 0.3, -0.2],
  ["steps", [17, "went", 0], 0.3, 0.2],
  ["herd", [18], 0.5, -0.2],
  ["wings", [18, "fowl", -0.2], 0.45, 0.1],
  ["rise", [20, "said", -0.2], 0.35, 0],
  ["lyre-day", [22, "seedtime", -0.4], 0.45, 0],
  ["lyre-end", [22, null, 0.8], 0.9, 0],
];

export const GENESIS_8: Story = {
  folder: "genesis-8",
  cover: "10-leaf",
  lines,
  tones: TONES,
  god: TONES.word,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
