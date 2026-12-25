// Jonah 2 in pictures and sounds, on the words of the King James Version: the prayer out of the
// fish's belly, and the dry land. It begins where Jonah 1 ends.

import { type At, LIGHT, type Scene, type Single, type Story, SWAY } from "./film";
import lines from "./jonah-2.json";
import { oklch, type Tone } from "./press";

// As in jonah-1.ts: the ink is the green-blue of the sea. The second colour is the cloak of the man who flees: seen
// here in the deep, in the fish, and out on the dry land.
const CLOAK = oklch(0.64, 0.2, 35);

const TONES = {
  deep: { paper: oklch(0.6, 0.06, 220), ink: oklch(0.09, 0.05, 240), ember: CLOAK, dusk: 0.65 },
  temple: { paper: oklch(0.9, 0.07, 85), ink: oklch(0.2, 0.06, 225), ember: CLOAK, dusk: 0.25 },
  rise: { paper: oklch(0.8, 0.06, 200), ink: oklch(0.13, 0.055, 232), ember: CLOAK, dusk: 0.4 },
  shore: { paper: oklch(0.95, 0.06, 88), ink: oklch(0.25, 0.06, 215), ember: CLOAK, dusk: 0 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // Out of the fish's belly.
  {
    art: "jonah-1/19-belly",
    at: 0,
    tone: "deep",
    cam: [
      [0, 0.5, 0.62, 1.9],
      [1, 0.5, 0.56, 1.3],
    ],
  },
  {
    art: "jonah-1/19-belly",
    at: [2],
    tone: "deep",
    cam: [
      [0, 0.5, 0.56, 1.3],
      [1, 0.5, 0.66, 2.2],
    ],
  },
  {
    art: "01-deep",
    at: [2, "out", -0.3],
    tone: "deep",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.47, 0.55, 1.4],
    ],
  },
  {
    art: "01-deep",
    at: [3],
    tone: "deep",
    cam: [
      [0, 0.47, 0.55, 1.4],
      [0.6, 0.5, 0.25, 1.6],
      [1, 0.5, 0.45, 1.2],
    ],
    spots: [[SWAY, 0.5, 0.2, 1, 0.3, 0.01, 1.2]],
  },
  {
    art: "01-deep",
    at: [4],
    tone: "deep",
    cam: [
      [0, 0.5, 0.45, 1.2],
      [1, 0.47, 0.62, 1.9],
    ],
  },
  {
    art: "03-temple",
    at: [4, "yet", -0.3],
    tone: "temple",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.57, 0.42, 1.7],
    ],
  },
  {
    art: "02-weeds",
    at: [5],
    tone: "deep",
    cam: [
      [0, 0.5, 0.35, 1.2],
      [1, 0.5, 0.62, 1.8],
    ],
    spots: [[SWAY, 0.5, 0.5, 1, 1, 0.008, 0.8]],
  },
  {
    art: "02-weeds",
    at: [6],
    tone: "deep",
    cam: [
      [0, 0.5, 0.62, 1.8],
      [1, 0.3, 0.4, 1.5],
    ],
    spots: [[SWAY, 0.5, 0.5, 1, 1, 0.008, 0.8]],
  },
  {
    art: "04-broughtup",
    at: [6, "yet", -0.3],
    tone: "rise",
    cam: [
      [0, 0.35, 0.7, 1.5],
      [1, 0.58, 0.3, 1.3],
    ],
  },
  {
    art: "jonah-1/19-belly",
    at: [7],
    tone: "deep",
    cam: [
      [0, 0.5, 0.66, 2],
      [1, 0.5, 0.58, 1.4],
    ],
  },
  {
    art: "03-temple",
    at: [7, "prayer", -0.5],
    tone: "temple",
    cam: [
      [0, 0.57, 0.45, 1.6],
      [1, 0.57, 0.38, 2.1],
    ],
  },
  {
    art: "jonah-1/19-belly",
    at: [8],
    tone: "deep",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "04-broughtup",
    at: [9],
    tone: "rise",
    cam: [
      [0, 0.5, 0.6, 1.2],
      [1, 0.58, 0.35, 1.5],
    ],
  },
  {
    art: "04-broughtup",
    at: [9, "Salvation", -0.3],
    tone: "rise",
    cam: [
      [0, 0.58, 0.35, 1.5],
      [1, 0.62, 0.2, 2],
    ],
    rays: [0.63, 0.07, 0.1, 0],
  },
  // The dry land.
  {
    art: "05-vomited",
    at: [10],
    tone: "shore",
    cam: [
      [0, 0.35, 0.35, 1.5],
      [1, 0.68, 0.7, 1.6],
    ],
    cut: LIGHT,
  },
  {
    art: "06-dryland",
    at: [10, null, 1.5],
    tone: "shore",
    cam: [
      [0, 0.5, 0.62, 1.6],
      [1, 0.6, 0.4, 1.1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  2: 1,
  3: 1.4,
  4: 1.4,
  5: 1.6,
  6: 1.2,
  7: 1.8,
  8: 1.4,
  9: 1.6,
  10: 2.6,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  deep: [
    [0, 0.6],
    [5, 0.6],
    [[0], 0.35],
    [[9, null, 0.6], 0.35],
    [[10], 0],
  ],
  sea: [
    [[9, null, 0.8], 0],
    [[10], 0.4],
    [[10, null, 9], 0.4],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-dark", 0.8, 0.35, 0],
  ["whale", 2.6, 0.4, 0],
  ["stars", [4, "yet", -0.2], 0.3, 0],
  ["light", [6, "yet", -0.2], 0.35, 0],
  ["stars", [7, "prayer", -0.3], 0.3, 0],
  ["lyre-day", [9, "Salvation", -0.3], 0.45, 0],
  ["whale", [10, "spake", -0.2], 0.4, 0],
  ["splash", [10, "vomited", -0.1], 0.5, 0],
  ["lyre-end", [10, null, 0.8], 0.9, 0],
];

export const JONAH_2: Story = {
  folder: "jonah-2",
  cover: "05-vomited",
  lines,
  tones: TONES,
  god: TONES.shore,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
