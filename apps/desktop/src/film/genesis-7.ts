// Genesis 7 in pictures and sounds, on the words of the King James Version: the ark is filled, the
// door is shut, and the waters cover the earth. God is not shown: a light through the clouds, and
// the door that shuts.

import { type At, INKED, type Scene, type Single, type Story, SWAY, SWELL, WIND } from "./film";
import lines from "./genesis-7.json";
import { oklch, type Tone } from "./press";

// The second colour is the one light left: the lamp carried in, and the window of the ark.
const LAMP = oklch(0.8, 0.16, 75);

const TONES = {
  dry: {
    paper: oklch(0.935, 0.05, 85),
    ink: oklch(0.25, 0.055, 258),
    ember: LAMP,
    dusk: 0,
  },
  call: {
    paper: oklch(0.97, 0.06, 92),
    ink: oklch(0.24, 0.07, 255),
    ember: LAMP,
    dusk: 0,
  },
  cloud: {
    paper: oklch(0.88, 0.035, 245),
    ink: oklch(0.21, 0.055, 262),
    ember: LAMP,
    dusk: 0.2,
  },
  eve: {
    paper: oklch(0.89, 0.06, 70),
    ink: oklch(0.22, 0.055, 265),
    ember: LAMP,
    dusk: 0.2,
  },
  rain: {
    paper: oklch(0.78, 0.04, 245),
    ink: oklch(0.16, 0.05, 262),
    ember: LAMP,
    dusk: 0.45,
  },
  storm: {
    paper: oklch(0.72, 0.045, 250),
    ink: oklch(0.13, 0.05, 266),
    ember: LAMP,
    dusk: 0.6,
  },
  under: {
    paper: oklch(0.74, 0.06, 205),
    ink: oklch(0.15, 0.05, 238),
    ember: LAMP,
    dusk: 0.5,
  },
  within: {
    paper: oklch(0.9, 0.075, 78),
    ink: oklch(0.14, 0.04, 275),
    ember: oklch(0.72, 0.19, 50),
    dusk: 0.4,
  },
  still: {
    paper: oklch(0.82, 0.03, 240),
    ink: oklch(0.14, 0.045, 262),
    ember: LAMP,
    dusk: 0.5,
  },
} satisfies Record<string, Tone>;

// Things in the air: [kind, how many, how fast, how large]. Kind 5 is rain.
const DROPS: Scene["bits"] = [5, 0.07, 2.6, 0.22];
const RAIN: Scene["bits"] = [5, 0.2, 3.4, 0.34];
const DOWNPOUR: Scene["bits"] = [5, 0.32, 4, 0.42];
const BUBBLES: Scene["bits"] = [1, 0.035, 0.22, 0.1];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // The word to Noah.
  {
    art: "01-ark",
    at: 0,
    tone: "dry",
    cam: [
      [0, 0.22, 0.5, 1.8],
      [1, 0.52, 0.48, 1.0],
    ],
  },
  {
    art: "02-called",
    at: [0],
    tone: "call",
    cam: [
      [0, 0.48, 0.7, 1.8],
      [0.45, 0.5, 0.45, 1.0],
      [1, 0.82, 0.6, 1.9],
    ],
    rays: [0.5, 0.02, 0.18, 0],
  },
  {
    art: "03-beasts",
    at: [2],
    tone: "dry",
    cam: [
      [0, 0.25, 0.6, 1.6],
      [0.5, 0.6, 0.55, 1.4],
      [1, 0.85, 0.3, 1.7],
    ],
    bits: [3, 0.02, 0.4, 0.12],
  },
  {
    art: "04-fowls",
    at: [3],
    tone: "dry",
    cam: [
      [0, 0.25, 0.3, 1.6],
      [1, 0.68, 0.68, 1.35],
    ],
    spots: [[WIND, 0.6, 0.25, 0.5, 0.25, 0.01, 0.6]],
  },
  {
    art: "05-cloud",
    at: [4],
    tone: "cloud",
    cam: [
      [0, 0.32, 0.68, 1.7],
      [0.6, 0.5, 0.5, 1.0],
      [1, 0.52, 0.25, 1.4],
    ],
    spots: [[WIND, 0.5, 0.2, 0.7, 0.22, 0.012, 0.5]],
  },
  {
    art: "05-cloud",
    at: [4, "every", -0.3],
    tone: "rain",
    cam: [
      [0, 0.52, 0.3, 1.4],
      [1, 0.72, 0.6, 2.0],
    ],
    spots: [[WIND, 0.5, 0.2, 0.7, 0.22, 0.012, 0.5]],
  },
  {
    art: "01-ark",
    at: [5],
    tone: "eve",
    cam: [
      [0, 0.62, 0.35, 1.5],
      [1, 0.44, 0.62, 2.0],
    ],
  },
  // Into the ark.
  {
    art: "06-family",
    at: [7],
    tone: "eve",
    poses: [[[7, "into", 0], "06-family-2"]],
    cam: [
      [0, 0.24, 0.66, 1.8],
      [0.5, 0.5, 0.5, 1.0],
      [1, 0.76, 0.4, 1.7],
    ],
  },
  {
    art: "07-two",
    at: [8],
    tone: "eve",
    poses: [[[8, "and", 0.4], "07-two-2"]],
    cam: [
      [0, 0.3, 0.72, 1.6],
      [1, 0.6, 0.5, 1.15],
    ],
  },
  {
    art: "08-creeping",
    at: [8, "every", -0.3],
    tone: "eve",
    cam: [
      [0, 0.25, 0.7, 1.9],
      [0.55, 0.6, 0.55, 1.6],
      [1, 0.84, 0.3, 1.9],
    ],
  },
  {
    art: "07-two-2",
    at: [9, "male", -0.3],
    tone: "eve",
    cam: [
      [0, 0.6, 0.5, 1.5],
      [1, 0.84, 0.4, 2.0],
    ],
  },
  // The flood comes.
  {
    art: "10-drops",
    at: [9, null, 1.2],
    tone: "cloud",
    cam: [
      [0, 0.72, 0.36, 1.7],
      [0.5, 0.5, 0.5, 1.0],
      [1, 0.24, 0.6, 1.7],
    ],
    bits: DROPS,
  },
  {
    art: "11-fountains",
    at: [11, "same", -0.2],
    tone: "rain",
    cut: INKED,
    cam: [
      [0, 0.5, 0.6, 1.0],
      [1, 0.3, 0.42, 1.6],
    ],
    spots: [
      [SWELL, 0.28, 0.4, 0.2, 0.5, 0.02, 2.2],
      [SWELL, 0.8, 0.35, 0.16, 0.4, 0.02, 2.6],
    ],
    bits: RAIN,
  },
  {
    art: "12-windows",
    at: [11, "windows", -0.3],
    tone: "storm",
    cam: [
      [0, 0.5, 0.28, 1.6],
      [1, 0.5, 0.5, 1.0],
    ],
    spots: [[SWELL, 0.5, 0.75, 0.3, 0.2, 0.012, 1.8]],
    bits: DOWNPOUR,
  },
  {
    art: "13-rain",
    at: [12],
    tone: "rain",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.7, 0.4, 1.5],
    ],
    bits: DOWNPOUR,
  },
  {
    art: "06-family",
    at: [13],
    tone: "rain",
    cam: [
      [0, 0.2, 0.66, 2.0],
      [1, 0.46, 0.55, 1.5],
    ],
    bits: RAIN,
  },
  {
    art: "06-family-2",
    at: [13, "wife", -0.4],
    tone: "rain",
    cam: [
      [0, 0.5, 0.55, 1.5],
      [1, 0.82, 0.38, 2.1],
    ],
    bits: RAIN,
  },
  {
    art: "07-two",
    at: [14],
    tone: "rain",
    cam: [
      [0, 0.62, 0.5, 1.3],
      [1, 0.3, 0.75, 1.7],
    ],
    bits: RAIN,
  },
  {
    art: "08-creeping",
    at: [14, "creeping", -0.4],
    tone: "rain",
    cam: [
      [0, 0.62, 0.5, 1.6],
      [1, 0.3, 0.68, 1.9],
    ],
    bits: RAIN,
  },
  {
    art: "04-fowls",
    at: [14, "fowl", -0.4],
    tone: "rain",
    cam: [
      [0, 0.62, 0.62, 1.3],
      [1, 0.25, 0.3, 1.7],
    ],
    spots: [[WIND, 0.6, 0.25, 0.5, 0.25, 0.012, 0.9]],
    bits: RAIN,
  },
  // The door.
  {
    art: "09-door",
    at: [15],
    tone: "rain",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.52, 0.66, 1.6],
    ],
    bits: RAIN,
  },
  {
    art: "09-door",
    at: [16],
    tone: "rain",
    poses: [[[16, null, 0.5], "09-door-2"]],
    cam: [
      [0, 0.55, 0.68, 1.9],
      [0.7, 0.5, 0.55, 1.3],
      [1, 0.55, 0.45, 1.1],
    ],
    bits: RAIN,
  },
  // The waters.
  {
    art: "13-rain",
    at: [17],
    tone: "storm",
    cam: [
      [0, 0.38, 0.6, 1.6],
      [1, 0.7, 0.42, 1.4],
    ],
    spots: [[SWAY, 0.5, 0.82, 0.9, 0.2, 0.006, 1.1]],
    bits: DOWNPOUR,
  },
  {
    art: "14-lifted",
    at: [17, "bare", -0.3],
    tone: "storm",
    cam: [
      [0, 0.6, 0.6, 1.5],
      [1, 0.58, 0.42, 1.15],
    ],
    spots: [
      [SWAY, 0.62, 0.4, 0.34, 0.2, 0.006, 0.8],
      [SWAY, 0.5, 0.75, 0.9, 0.2, 0.008, 1.1],
    ],
    bits: RAIN,
  },
  {
    art: "15-waters",
    at: [18],
    tone: "storm",
    poses: [[[18, "ark", 0], "15-waters-2"]],
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.48, 0.58, 1.6],
    ],
    spots: [[SWAY, 0.5, 0.6, 0.9, 0.4, 0.008, 1]],
    bits: RAIN,
  },
  {
    art: "16-hills",
    at: [19],
    tone: "storm",
    cam: [
      [0, 0.28, 0.4, 1.6],
      [1, 0.74, 0.52, 1.5],
    ],
    spots: [
      [WIND, 0.2, 0.25, 0.3, 0.3, 0.014, 1.2],
      [SWAY, 0.6, 0.75, 0.8, 0.25, 0.008, 1.1],
    ],
    bits: RAIN,
  },
  {
    art: "17-mountains",
    at: [20],
    tone: "storm",
    cam: [
      [0, 0.52, 0.6, 2.0],
      [1, 0.56, 0.45, 1.0],
    ],
    spots: [[SWAY, 0.5, 0.65, 0.9, 0.3, 0.008, 1]],
    bits: DROPS,
  },
  // Under them.
  {
    art: "18-below",
    at: [21],
    tone: "under",
    cut: INKED,
    cam: [
      [0, 0.6, 0.2, 1.7],
      [1, 0.5, 0.5, 1.0],
    ],
    spots: [[SWAY, 0.5, 0.5, 0.9, 0.9, 0.004, 0.6]],
    bits: BUBBLES,
  },
  {
    art: "18-below",
    at: [22],
    tone: "under",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.32, 0.6, 1.9],
    ],
    spots: [[SWAY, 0.5, 0.5, 0.9, 0.9, 0.004, 0.6]],
    bits: BUBBLES,
  },
  // The ark alone.
  {
    art: "19-alone",
    at: [23],
    tone: "still",
    cut: INKED,
    cam: [
      [0, 0.5, 0.63, 1.35],
      [1, 0.53, 0.66, 2.1],
    ],
    spots: [[SWAY, 0.5, 0.82, 0.9, 0.14, 0.005, 0.7]],
  },
  {
    art: "20-within",
    at: [23, "Noah", -0.3],
    tone: "within",
    cam: [
      [0, 0.5, 0.68, 2.1],
      [1, 0.5, 0.5, 1.0],
    ],
    spots: [[SWELL, 0.5, 0.7, 0.05, 0.08, 0.02, 1.6]],
  },
  {
    art: "19-alone",
    at: [24],
    tone: "still",
    cam: [
      [0, 0.54, 0.66, 2.2],
      [1, 0.5, 0.63, 1.35],
    ],
    spots: [[SWAY, 0.5, 0.82, 0.9, 0.14, 0.005, 0.7]],
  },
];

// The pause before a line, where it is not the usual one.
const HOLD: Record<number, number> = {
  0: 6,
  2: 1.2,
  5: 2.4,
  7: 2,
  8: 1.4,
  10: 4,
  12: 1.8,
  13: 1.8,
  15: 1.6,
  17: 3.6,
  18: 1.4,
  19: 1.4,
  21: 2.8,
  23: 2.6,
  24: 3.2,
};
const AFTER = 12;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  dry: [
    [0, 0.8],
    [4.6, 0.8],
    [[0], 0.55],
    [[4], 0.7],
    [[4, "every", 0], 0.5],
    [[5], 0.7],
    [[9, null, 0.6], 0.6],
    [[10], 0],
  ],
  rain: [
    [[9, null, 0.8], 0],
    [[10], 0.3],
    [[11, "same", -0.2], 0.45],
    [[11, "windows", 0], 0.9],
    [[12], 1],
    [[17], 0.9],
    [[20, null, 0], 0.8],
    [[21], 0.12],
    [[22, null, 0.4], 0.12],
    [[23], 0.4],
    [[23, "Noah", -0.3], 0.3],
    [[23, "Noah", 0.5], 0],
  ],
  sea: [
    [[17, "bare", -0.3], 0],
    [[18], 0.6],
    [[20, null, 0], 0.8],
    [[21], 0],
    [[22, null, 0.4], 0],
    [[23], 0.6],
    [[23, "Noah", -0.3], 0.5],
    [[23, "Noah", 0.5], 0.1],
    [[23, null, 2], 0.1],
    [[24], 0.6],
    [[24, null, 4], 0.6],
  ],
  deep: [
    [[20, null, 0.6], 0],
    [[21], 0.7],
    [[22, null, 0], 0.7],
    [[23], 0],
  ],
  hold: [
    [[23, "Noah", -0.4], 0],
    [[23, "Noah", 0.5], 0.85],
    [[23, null, 2], 0.85],
    [[24], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.45, 0],
  ["light", 3.4, 0.22, 0],
  ["herd", [2, "beast", 0], 0.3, -0.2],
  ["wings", [3, "fowls", -0.2], 0.4, -0.2],
  ["thunder-far", [4, "rain", -0.3], 0.45, 0.1],
  ["gust", [4, "every", -0.4], 0.35, 0],
  ["steps", [7, "went", 0], 0.3, -0.2],
  ["herd", [8], 0.35, -0.1],
  ["thunder-far", [9, null, 1.4], 0.45, -0.2],
  ["burst", [11, "same", -0.3], 0.5, 0],
  ["thunder", [11, null, 0.15], 0.7, 0],
  ["thunder-far", [12, null, 0.3], 0.4, 0.3],
  ["steps", [13, "entered", 0], 0.25, -0.2],
  ["herd", [14, "beast", 0], 0.3, 0.1],
  ["wings", [14, "fowl", -0.2], 0.35, 0.2],
  ["shut", [16, null, -0.4], 0.8, 0],
  ["thunder-far", [16, null, 2], 0.35, -0.3],
  ["creak", [17, "bare", -0.2], 0.5, 0.1],
  ["thunder", [18, "ark", -0.6], 0.4, 0.2],
  ["creak", [18, null, 0.2], 0.4, -0.1],
  ["thunder-far", [19, "hills", -0.3], 0.4, -0.2],
  ["lyre-dark", [20, null, 0.8], 0.4, 0],
  ["creak", [23, "Noah", -0.2], 0.3, 0],
  ["lyre-end", [24, null, 0.8], 0.9, 0],
];

export const GENESIS_7: Story = {
  folder: "genesis-7",
  cover: "14-lifted",
  lines,
  tones: TONES,
  god: TONES.call,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
