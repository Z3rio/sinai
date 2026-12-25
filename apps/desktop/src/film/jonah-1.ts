// Jonah 1 in pictures and sounds, on the words of the King James Version: the word that comes to
// Jonah, the ship to Tarshish, the tempest, the lot, and the great fish. God is not shown: a light
// through the clouds.

import { type At, BURN, INKED, LIGHT, type Scene, type Single, type Story, WIND } from "./film";
import lines from "./jonah-1.json";
import { oklch, type Tone } from "./press";

// The ink is the green-blue of the sea. The second colour is the cloak of the man who flees: he can
// be followed down to Joppa, into the hold, into the sea, into the fish and out on the dry land.
const CLOAK = oklch(0.64, 0.2, 35);

const TONES = {
  land: { paper: oklch(0.94, 0.045, 95), ink: oklch(0.25, 0.06, 215), ember: CLOAK, dusk: 0 },
  light: { paper: oklch(0.975, 0.05, 95), ink: oklch(0.24, 0.06, 215), ember: CLOAK, dusk: 0 },
  nineveh: { paper: oklch(0.9, 0.07, 65), ink: oklch(0.22, 0.06, 30), ember: CLOAK, dusk: 0.15 },
  harbour: { paper: oklch(0.93, 0.05, 90), ink: oklch(0.25, 0.065, 220), ember: CLOAK, dusk: 0 },
  hold: { paper: oklch(0.68, 0.045, 235), ink: oklch(0.12, 0.05, 240), ember: CLOAK, dusk: 0.55 },
  storm: { paper: oklch(0.76, 0.045, 225), ink: oklch(0.12, 0.055, 235), ember: CLOAK, dusk: 0.5 },
  calm: { paper: oklch(0.86, 0.04, 205), ink: oklch(0.16, 0.055, 225), ember: CLOAK, dusk: 0.3 },
  deep: { paper: oklch(0.6, 0.06, 220), ink: oklch(0.09, 0.05, 240), ember: CLOAK, dusk: 0.65 },
} satisfies Record<string, Tone>;

const RAIN: Scene["bits"] = [5, 0.2, 3.4, 0.34];
const DOWNPOUR: Scene["bits"] = [5, 0.32, 4, 0.42];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // The word comes to Jonah.
  {
    art: "01-word",
    at: 0,
    tone: "land",
    cam: [
      [0, 0.28, 0.5, 1.3],
      [0.5, 0.3, 0.5, 1.5],
      [1, 0.68, 0.3, 1.7],
    ],
  },
  {
    art: "02-nineveh",
    at: [1, "go", -0.3],
    tone: "nineveh",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.58, 0.45, 1.6],
    ],
    told: true,
  },
  // He flees the other way.
  {
    art: "03-flee",
    at: [2],
    tone: "land",
    cam: [
      [0, 0.7, 0.3, 1.5],
      [1, 0.27, 0.55, 1.5],
    ],
  },
  {
    art: "04-joppa",
    at: [2, "went", -0.3],
    tone: "harbour",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.68, 0.4, 1.5],
    ],
  },
  {
    art: "04-joppa",
    at: [2, "so", -0.3],
    tone: "harbour",
    cam: [
      [0, 0.68, 0.4, 1.5],
      [1, 0.52, 0.78, 1.9],
    ],
  },
  {
    art: "05-down",
    at: [2, "into", -0.5],
    tone: "hold",
    cam: [
      [0, 0.5, 0.35, 1.2],
      [1, 0.5, 0.62, 1.6],
    ],
  },
  // The tempest.
  {
    art: "06-tempest",
    at: [3],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.72, 0.45, 1.7],
    ],
    cut: INKED,
    spots: [[WIND, 0.5, 0.5, 1, 1, 0.014, 1.4]],
    bits: RAIN,
  },
  {
    art: "07-mariners",
    at: [4],
    tone: "storm",
    cam: [
      [0, 0.42, 0.62, 1.4],
      [1, 0.68, 0.55, 1.5],
    ],
    bits: RAIN,
  },
  {
    art: "08-asleep",
    at: [4, "But", -0.3],
    tone: "hold",
    cam: [
      [0, 0.68, 0.3, 1.5],
      [1, 0.32, 0.62, 1.6],
    ],
  },
  {
    art: "09-captain",
    at: [5],
    tone: "hold",
    cam: [
      [0, 0.5, 0.5, 1],
      [0.5, 0.62, 0.4, 1.4],
      [1, 0.35, 0.55, 1.6],
    ],
  },
  {
    art: "07-mariners",
    at: [7],
    tone: "storm",
    cam: [
      [0, 0.3, 0.45, 1.5],
      [1, 0.46, 0.65, 1.5],
    ],
    bits: RAIN,
  },
  {
    art: "10-lots",
    at: [9],
    tone: "storm",
    cam: [
      [0, 0.5, 0.45, 1.2],
      [1, 0.76, 0.7, 1.8],
    ],
  },
  // Whence comest thou?
  {
    art: "11-questions",
    at: [10],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.5, 1.5],
    ],
    bits: RAIN,
  },
  {
    art: "12-hebrew",
    at: [12],
    tone: "storm",
    cam: [
      [0, 0.5, 0.55, 1.2],
      [1, 0.55, 0.32, 1.7],
    ],
    bits: RAIN,
  },
  {
    art: "11-questions",
    at: [14],
    tone: "storm",
    cam: [
      [0, 0.32, 0.5, 1.6],
      [1, 0.68, 0.5, 1.6],
    ],
    bits: RAIN,
  },
  {
    art: "03-flee",
    at: [16],
    tone: "land",
    cam: [
      [0, 0.3, 0.55, 1.6],
      [1, 0.65, 0.3, 1.5],
    ],
  },
  {
    art: "11-questions",
    at: [17],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1.7],
      [1, 0.5, 0.5, 1.1],
    ],
    bits: RAIN,
  },
  {
    art: "06-tempest",
    at: [18, "for", -0.3],
    tone: "storm",
    cam: [
      [0, 0.72, 0.45, 1.7],
      [1, 0.66, 0.48, 1.3],
    ],
    spots: [[WIND, 0.5, 0.5, 1, 1, 0.014, 1.4]],
    bits: DOWNPOUR,
  },
  {
    art: "12-hebrew",
    at: [19],
    tone: "storm",
    cam: [
      [0, 0.55, 0.35, 1.6],
      [1, 0.4, 0.5, 1.5],
    ],
    bits: RAIN,
  },
  {
    art: "06-tempest",
    at: [20, "for", -0.3],
    tone: "storm",
    cam: [
      [0, 0.4, 0.6, 1.6],
      [1, 0.7, 0.45, 1.4],
    ],
    spots: [[WIND, 0.5, 0.5, 1, 1, 0.014, 1.4]],
    bits: DOWNPOUR,
  },
  {
    art: "13-rowed",
    at: [21],
    tone: "storm",
    cam: [
      [0, 0.5, 0.65, 1.4],
      [1, 0.6, 0.38, 1.6],
    ],
    bits: DOWNPOUR,
  },
  {
    art: "14-cried",
    at: [22],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.5],
    ],
    bits: RAIN,
  },
  // Into the sea.
  {
    art: "15-cast",
    at: [24],
    tone: "storm",
    cam: [
      [0, 0.4, 0.35, 1.5],
      [1, 0.7, 0.42, 1.7],
    ],
    bits: RAIN,
  },
  {
    art: "16-ceased",
    at: [24, "ceased", -0.9],
    tone: "calm",
    cam: [
      [0, 0.5, 0.5, 1.4],
      [1, 0.5, 0.5, 1],
    ],
    cut: LIGHT,
  },
  {
    art: "17-vows",
    at: [25],
    tone: "calm",
    cam: [
      [0, 0.5, 0.62, 1.4],
      [1, 0.5, 0.32, 1.5],
    ],
    spots: [[BURN, 0.51, 0.66, 0.1, 0.12, 0.012, 1]],
  },
  {
    art: "18-fish",
    at: [26],
    tone: "deep",
    cam: [
      [0, 0.62, 0.28, 1.6],
      [1, 0.5, 0.55, 1.3],
    ],
  },
  {
    art: "19-belly",
    at: [26, "And", -0.3],
    tone: "deep",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.62, 1.9],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.2,
  2: 2,
  3: 2.2,
  4: 1.4,
  5: 1.6,
  7: 1.4,
  9: 1,
  10: 1.4,
  12: 1,
  14: 1.6,
  16: 1,
  17: 1.4,
  19: 1.2,
  21: 1.8,
  22: 1.6,
  24: 2.2,
  25: 2.4,
  26: 2.6,
};

const AFTER = 10;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  green: [
    [0, 0.5],
    [5, 0.5],
    [[0], 0.25],
    [[2, "went", -0.3], 0.25],
    [[2, "went", 0.6], 0],
  ],
  sea: [
    [[2, "went", -0.3], 0],
    [[2, "went", 0.6], 0.3],
    [[2, "into", -0.5], 0.3],
    [[2, "into", 0.3], 0.1],
    [[2, null, 0.4], 0.1],
    [[3], 0.6],
    [[3, null, 0.4], 0.5],
    [[4, "But", -0.3], 0.5],
    [[4, "But", 0.4], 0.2],
    [[6, null, 0.4], 0.2],
    [[7], 0.45],
    [[24, "ceased", -0.9], 0.45],
    [[24, "ceased", 0.3], 0.15],
    [[25, null, 0.6], 0.15],
    [[26], 0],
  ],
  rain: [
    [[2, null, 0.6], 0],
    [[3], 0.5],
    [[4, "But", -0.3], 0.4],
    [[4, "But", 0.4], 0.12],
    [[6, null, 0.4], 0.12],
    [[7], 0.35],
    [[24, "ceased", -0.9], 0.35],
    [[24, "ceased", 0], 0],
  ],
  hold: [
    [[2, "into", -0.5], 0],
    [[2, "into", 0.3], 0.4],
    [[2, null, 0.4], 0.4],
    [[3], 0],
    [[4, "But", -0.3], 0],
    [[4, "But", 0.4], 0.4],
    [[6, null, 0.4], 0.4],
    [[7], 0],
  ],
  unease: [
    [[9, null, 0.3], 0],
    [[10], 0.2],
    [[20, null, 0.4], 0.2],
    [[21], 0],
  ],
  deep: [
    [[25, null, 0.8], 0],
    [[26], 0.5],
    [[26, null, 8], 0.5],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["light", [1], 0.3, 0],
  ["steps", [2], 0.3, -0.1],
  ["crowd", [2, "went", 0], 0.25, 0.2],
  ["pluck", [2, "paid", -0.1], 0.3, -0.2],
  ["creak", [2, "into", -0.2], 0.3, 0],
  ["gust", [3, "sent", -0.2], 0.6, 0],
  ["thunder", [3, "mighty", -0.2], 0.6, 0.2],
  ["creak", [3, "broken", -0.4], 0.4, -0.2],
  ["crowd", [4, "cried", -0.2], 0.3, 0],
  ["splash", [4, "cast", -0.1], 0.35, 0.3],
  ["splash", [4, "lighten", 0], 0.25, -0.3],
  ["steps", [5], 0.25, 0],
  ["thunder-far", [6, "arise", -0.2], 0.25, 0.3],
  ["pluck", [9, "fell", -0.1], 0.35, 0],
  ["thunder", [13, null, 0.2], 0.5, 0],
  ["crowd", [14, "exceedingly", -0.3], 0.3, 0],
  ["gust", [18, "for", -0.2], 0.4, 0],
  ["thunder-far", [20, "for", 0], 0.3, -0.2],
  ["creak", [21, "rowed", -0.2], 0.4, 0],
  ["splash", [21, "but", -0.2], 0.3, 0.2],
  ["thunder", [21, null, 0.2], 0.55, 0],
  ["crowd", [22, "cried", -0.2], 0.3, 0],
  ["splash", [24, "cast", 0.3], 0.5, 0],
  ["light", [24, "ceased", -0.6], 0.35, 0],
  ["stars", [24, null, 0.6], 0.3, 0],
  ["lyre-day", [25, "feared", -0.3], 0.35, 0],
  ["whale", [26, "great", -0.3], 0.5, 0],
  ["lyre-end", [26, null, 0.8], 0.8, 0],
];

export const JONAH_1: Story = {
  folder: "jonah-1",
  cover: "06-tempest",
  lines,
  tones: TONES,
  god: TONES.light,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
