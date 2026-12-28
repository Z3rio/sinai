// Isaiah 53 in pictures and sounds, on the words of the King James Version: the servant who
// suffers for many. He is shown as Jesus is in the other films: a covered shape seen from behind
// or far off, never his face. Nothing that is done to him is drawn: no wound, no stripe, no blow,
// no cross. The chapter is told through what it gives itself: the tender plant and the root out
// of dry ground, people turned away, the load he carries, sheep gone astray, the lamb led and the
// sheep before her shearers (both whole and alive), an empty cell and a road, a closed tomb in
// rock; and after it seed, morning and the many, as a crowd of backs in the light. God is not
// shown, and the arm of the LORD is light.

import { type At, type Scene, type Single, type Story, SWAY } from "./film";
import lines from "./isaiah-53.json";
import { oklch, type Tone } from "./press";

// The second colour is life and nothing else: the light through the cloud, the tender plant,
// and after the grave the new shoots and the morning. Between the plant and the tomb there is none.
const LIFE = oklch(0.79, 0.16, 86);

const TONES = {
  town: { paper: oklch(0.89, 0.05, 68), ink: oklch(0.2, 0.04, 40), ember: LIFE, dusk: 0.22 },
  cloud: { paper: oklch(0.86, 0.03, 250), ink: oklch(0.17, 0.04, 258), ember: LIFE, dusk: 0.3 },
  dry: { paper: oklch(0.935, 0.05, 84), ink: oklch(0.23, 0.04, 54), ember: LIFE, dusk: 0.05 },
  day: { paper: oklch(0.93, 0.045, 78), ink: oklch(0.22, 0.04, 46), ember: LIFE, dusk: 0.08 },
  // The man of sorrows, and those who look on from far off.
  sorrow: { paper: oklch(0.85, 0.035, 285), ink: oklch(0.17, 0.045, 290), ember: LIFE, dusk: 0.32 },
  load: { paper: oklch(0.87, 0.045, 60), ink: oklch(0.18, 0.04, 32), ember: LIFE, dusk: 0.28 },
  fold: { paper: oklch(0.9, 0.055, 72), ink: oklch(0.2, 0.045, 38), ember: LIFE, dusk: 0.18 },
  night: { paper: oklch(0.84, 0.03, 262), ink: oklch(0.14, 0.04, 268), ember: LIFE, dusk: 0.38 },
  // The cell, the road, the graves and the tomb.
  stone: { paper: oklch(0.82, 0.02, 262), ink: oklch(0.15, 0.025, 266), ember: LIFE, dusk: 0.42 },
  dawn: { paper: oklch(0.94, 0.06, 82), ink: oklch(0.22, 0.05, 36), ember: LIFE, dusk: 0.06 },
  // While God speaks, at the last.
  word: { paper: oklch(0.96, 0.06, 90), ink: oklch(0.21, 0.045, 48), ember: LIFE, dusk: 0.03 },
} satisfies Record<string, Tone>;

// Motes of light in the air: [kind, how many, how fast, how large].
const MOTES: Scene["bits"] = [1, 0.04, 0.3, 0.14];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Who hath believed our report?
  {
    art: "01-report",
    at: 0,
    tone: "town",
    cam: [
      [0, 0.45, 0.52, 1.15],
      [1, 0.55, 0.42, 1.55],
    ],
  },
  // The arm of the LORD: light, and no arm.
  {
    art: "02-arm",
    at: [0, "and", -0.3],
    tone: "cloud",
    cam: [
      [0, 0.7, 0.5, 1.1],
      [1, 0.74, 0.36, 1.5],
    ],
    rays: [0.77, 0.2, 0.04, 1],
  },
  // A tender plant, and a root out of a dry ground.
  {
    art: "03-plant",
    at: [1],
    tone: "dry",
    cam: [
      [0, 0.5, 0.56, 1.2],
      [1, 0.495, 0.61, 2.1],
    ],
    spots: [[SWAY, 0.495, 0.6, 0.08, 0.14, 0.006, 1]],
  },
  {
    art: "04-root",
    at: [1, "and", -0.2],
    tone: "dry",
    cam: [
      [0, 0.49, 0.3, 1.7],
      [1, 0.47, 0.6, 1.25],
    ],
  },
  // No form nor comeliness.
  {
    art: "05-noform",
    at: [1, "hath", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.47, 1.4],
    ],
  },
  {
    art: "05-noform",
    at: [1, "when", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.46, 1.8],
      [1, 0.5, 0.46, 2.5],
    ],
  },
  // Despised and rejected of men.
  {
    art: "06-rejected",
    at: [2],
    tone: "sorrow",
    cam: [
      [0, 0.55, 0.52, 1.25],
      [1, 0.52, 0.53, 1.6],
    ],
  },
  {
    art: "07-sorrows",
    at: [2, "man", -0.3],
    tone: "sorrow",
    cam: [
      [0, 0.58, 0.52, 1.2],
      [1, 0.64, 0.55, 1.8],
    ],
  },
  {
    art: "08-hidfaces",
    at: [2, "we", -0.3],
    tone: "sorrow",
    cam: [
      [0, 0.3, 0.45, 1.5],
      [1, 0.56, 0.45, 1.25],
    ],
  },
  {
    art: "06-rejected",
    at: [2, "was", -0.4],
    tone: "sorrow",
    cam: [
      [0, 0.47, 0.55, 2],
      [1, 0.45, 0.55, 2.6],
    ],
  },
  // He hath borne our griefs.
  {
    art: "09-borne",
    at: [3],
    tone: "load",
    cam: [
      [0, 0.49, 0.56, 1.3],
      [1, 0.49, 0.555, 1.45],
    ],
  },
  {
    art: "10-esteemed",
    at: [3, "yet", -0.3],
    tone: "load",
    cam: [
      [0, 0.3, 0.57, 1.35],
      [1, 0.85, 0.47, 1.9],
    ],
  },
  // Wounded, bruised: nothing of it is drawn.
  {
    art: "07-sorrows",
    at: [4],
    tone: "sorrow",
    cam: [
      [0, 0.66, 0.56, 1.9],
      [1, 0.66, 0.565, 2.3],
    ],
  },
  {
    art: "11-peace",
    at: [4, "the", -0.3],
    tone: "night",
    cam: [
      [0, 0.3, 0.59, 1.2],
      [1, 0.82, 0.36, 1.4],
    ],
  },
  {
    art: "12-healed",
    at: [4, "with", -0.4],
    tone: "day",
    cam: [
      [0, 0.4, 0.56, 1.4],
      [1, 0.8, 0.38, 1.8],
    ],
  },
  // All we like sheep.
  {
    art: "13-astray",
    at: [5],
    tone: "fold",
    cam: [
      [0, 0.42, 0.58, 1.4],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  {
    art: "14-ownway",
    at: [5, "turned", -0.5],
    tone: "fold",
    cam: [
      [0, 0.45, 0.62, 1.5],
      [1, 0.5, 0.42, 1.15],
    ],
  },
  {
    art: "09-borne",
    at: [5, "and", -0.2],
    tone: "load",
    cam: [
      [0, 0.49, 0.555, 1.45],
      [1, 0.49, 0.56, 1.3],
    ],
  },
  // He opened not his mouth.
  {
    art: "17-silent",
    at: [6],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.5, 0.46, 1.9],
    ],
  },
  // The lamb and the sheep, alive and unhurt.
  {
    art: "15-lamb",
    at: [6, "brought", -0.5],
    tone: "fold",
    cam: [
      [0, 0.5, 0.51, 1.15],
      [1, 0.52, 0.51, 1.3],
    ],
  },
  {
    art: "16-shearers",
    at: [6, "sheep", -0.6],
    tone: "fold",
    cam: [
      [0, 0.5, 0.52, 1.15],
      [1, 0.54, 0.52, 1.25],
    ],
  },
  {
    art: "17-silent",
    at: [6, "so", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.465, 2.1],
      [1, 0.5, 0.47, 2.5],
    ],
  },
  // From prison and from judgment.
  {
    art: "18-prison",
    at: [7],
    tone: "stone",
    cam: [
      [0, 0.52, 0.5, 1.15],
      [1, 0.47, 0.5, 1.7],
    ],
  },
  {
    art: "19-road",
    at: [7, "who", -0.4],
    tone: "stone",
    cam: [
      [0, 0.4, 0.5, 1.15],
      [1, 0.6, 0.52, 1.5],
    ],
  },
  // Cut off out of the land of the living.
  {
    art: "20-cutoff",
    at: [7, "for", -0.3],
    tone: "stone",
    cam: [
      [0, 0.6, 0.5, 1.3],
      [1, 0.5, 0.52, 1.7],
    ],
  },
  {
    art: "19-road",
    at: [7, "transgression", -0.5],
    tone: "stone",
    cam: [
      [0, 0.66, 0.55, 2],
      [1, 0.66, 0.555, 2.6],
    ],
  },
  // His grave.
  {
    art: "21-graves",
    at: [8],
    tone: "stone",
    cam: [
      [0, 0.5, 0.52, 1.15],
      [1, 0.6, 0.55, 1.6],
    ],
  },
  {
    art: "22-tomb",
    at: [8, "and", -0.2],
    tone: "stone",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.49, 0.5, 1.4],
    ],
  },
  {
    art: "23-night",
    at: [8, "because", -0.3],
    tone: "night",
    cam: [
      [0, 0.53, 0.55, 1.9],
      [1, 0.52, 0.42, 1.1],
    ],
  },
  {
    art: "22-tomb",
    at: [9],
    tone: "stone",
    cam: [
      [0, 0.485, 0.5, 1.6],
      [1, 0.485, 0.49, 2.1],
    ],
  },
  {
    art: "20-cutoff",
    at: [9, "when", -0.3],
    tone: "stone",
    cam: [
      [0, 0.46, 0.54, 2],
      [1, 0.46, 0.54, 2.5],
    ],
  },
  // He shall see his seed.
  {
    art: "24-seed",
    at: [9, "see", -0.7],
    tone: "dawn",
    cam: [
      [0, 0.49, 0.46, 2.2],
      [1, 0.5, 0.5, 1.3],
    ],
  },
  {
    art: "25-days",
    at: [9, "prolong", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1.5],
      [1, 0.5, 0.46, 1.1],
    ],
    spots: [[SWAY, 0.5, 0.3, 0.7, 0.5, 0.005, 0.8]],
    rays: [0.32, 0.62, 0.04, 1],
  },
  {
    art: "26-prosper",
    at: [9, "prosper", -0.4],
    tone: "dawn",
    cam: [
      [0, 0.62, 0.55, 1.4],
      [1, 0.5, 0.42, 1.15],
    ],
    spots: [[SWAY, 0.45, 0.6, 1, 0.6, 0.008, 1]],
    rays: [0.5, 0.24, 0.035, 1],
  },
  // And shall be satisfied.
  {
    art: "27-satisfied",
    at: [10],
    tone: "dawn",
    cam: [
      [0, 0.3, 0.46, 1.5],
      [1, 0.4, 0.46, 1.2],
    ],
    rays: [0.85, 0.27, 0.035, 1],
  },
  // The many, as backs in the light; from here on it is God who speaks.
  {
    art: "28-many",
    at: [11],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.56, 1.5],
      [1, 0.5, 0.44, 1.15],
    ],
    bits: MOTES,
    rays: [0.5, 0.3, 0.045, 1],
  },
  {
    art: "29-loads",
    at: [11, "for", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.45, 0.6, 1.4],
      [1, 0.6, 0.45, 1.4],
    ],
    rays: [0.67, 0.27, 0.04, 1],
  },
  // A portion with the great.
  {
    art: "30-portion",
    at: [12],
    tone: "word",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.52, 0.46, 1.3],
    ],
    rays: [0.55, 0.08, 0.04, 1],
  },
  {
    art: "30-portion",
    at: [12, "and", -0.3],
    tone: "word",
    cam: [
      [0, 0.3, 0.6, 1.8],
      [1, 0.5, 0.5, 1.4],
    ],
    rays: [0.55, 0.08, 0.04, 1],
  },
  {
    art: "31-poured",
    at: [12, "because", -0.3],
    tone: "word",
    cam: [
      [0, 0.42, 0.45, 1.6],
      [1, 0.45, 0.58, 1.3],
    ],
  },
  // Numbered with the transgressors: one of those going away.
  {
    art: "19-road",
    at: [12, "numbered", -0.5],
    tone: "stone",
    cam: [
      [0, 0.62, 0.54, 1.8],
      [1, 0.66, 0.555, 2.4],
    ],
    told: true,
  },
  {
    art: "29-loads",
    at: [12, "bare", -0.4],
    tone: "word",
    cam: [
      [0, 0.62, 0.42, 1.7],
      [1, 0.64, 0.4, 2],
    ],
    rays: [0.67, 0.27, 0.04, 1],
  },
  // He made intercession.
  {
    art: "32-intercession",
    at: [12, "made", -0.4],
    tone: "word",
    cam: [
      [0, 0.5, 0.55, 1.2],
      [0.5, 0.5, 0.42, 1.6],
      [1, 0.5, 0.36, 2.2],
    ],
    bits: MOTES,
    rays: [0.5, 0.22, 0.05, 1],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 5.6,
  1: 1.6,
  2: 1.6,
  3: 1.4,
  4: 1.2,
  5: 1.6,
  6: 1.6,
  7: 1.8,
  8: 1.8,
  9: 2.2,
  10: 1.6,
  11: 1.1,
  12: 2.4,
};

const AFTER = 12;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The dry land: the town, the plant, the hill and the road.
  dry: [
    [0, 0.35],
    [[1, null, 0.3], 0.35],
    [[2], 0],
    [[6, null, 0.3], 0],
    [[7], 0.25],
    [[7, null, 0.3], 0.25],
    [[8], 0],
  ],
  // Those who turn away, and the load.
  dusk: [
    [[1, null, 0.3], 0],
    [[2], 0.3],
    [[4, null, 0.3], 0.3],
    [[5], 0],
  ],
  // The sheep.
  fold: [
    [[4, null, 0.3], 0],
    [[5], 0.3],
    [[5, null, 0.3], 0.3],
    [[6], 0],
    [[6, "brought", -0.8], 0],
    [[6, "brought", 0], 0.3],
    [[6, "so", -0.6], 0.3],
    [[6, "so", 0.2], 0],
  ],
  // The court by night, and the garden of the tomb.
  night: [
    [[5, null, 0.3], 0],
    [[6], 0.3],
    [[6, "brought", -0.8], 0.3],
    [[6, "brought", 0], 0],
    [[6, "so", -0.6], 0],
    [[6, "so", 0.2], 0.3],
    [[6, null, 0.3], 0.3],
    [[7], 0],
    [[7, null, 0.3], 0],
    [[8], 0.3],
    [[9, "see", -1], 0.3],
    [[9, "see", 0], 0],
  ],
  // After the grave: morning over the field.
  green: [
    [[9, "see", -1], 0],
    [[9, "see", 0], 0.3],
    [[12, null, 1.5], 0.3],
    [[12, null, 4], 0.4],
    [[12, null, 11], 0.4],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["light", [0, "and", -0.3], 0.3, 0],
  ["grow", [1], 0.3, 0],
  ["lyre-dark", [2], 0.3, 0],
  ["gate", [2, "was", -0.4], 0.25, 0],
  ["steps", [3], 0.2, 0],
  ["lyre-dark", [4], 0.25, 0],
  ["lyre-day", [4, "with", -0.4], 0.25, 0],
  ["herd", [5], 0.25, 0],
  ["lyre-dark", [6], 0.25, 0],
  ["creak", [7], 0.25, 0],
  ["lyre-dark", [7, "for", -0.3], 0.3, 0],
  ["shut", [8, "and", -0.2], 0.3, 0],
  ["stars", [8, "because", -0.3], 0.25, 0],
  ["grow", [9, "see", -0.7], 0.3, 0],
  ["light", [9, "prolong", -0.3], 0.3, 0],
  ["lyre-day", [10], 0.3, 0],
  ["choir", [11], 0.3, 0],
  ["light", [12], 0.3, 0],
  ["lyre-dark", [12, "numbered", -0.5], 0.2, 0],
  ["choir", [12, "made", -0.4], 0.3, 0],
  ["lyre-end", [12, null, 0.8], 0.9, 0],
];

export const ISAIAH_53: Story = {
  folder: "isaiah-53",
  cover: "03-plant",
  lines,
  tones: TONES,
  god: TONES.word,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
