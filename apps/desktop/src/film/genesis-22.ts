// Genesis 22 in pictures and sounds, on the words of the King James Version: the call by night,
// three days to the mountain, the wood on the son's back and the fire in the father's hand, the
// altar, the voice out of heaven, the ram in the thicket, and the promise under the stars. The
// binding is seen only from far off, small against the sky, and the knife only in a lifted hand;
// neither God nor the angel is shown, only light.

import type { At, Scene, Single, Story } from "./film";
import lines from "./genesis-22.json";
import { oklch, type Tone } from "./press";

// The second colour is red, and only ever fire: the coals he carries, and the burnt offering.
const FIRE = oklch(0.58, 0.19, 30);

const TONES = {
  night: { paper: oklch(0.8, 0.04, 232), ink: oklch(0.16, 0.04, 205), ember: FIRE, dusk: 0.55 },
  // Early in the morning, before the sun.
  grey: { paper: oklch(0.88, 0.02, 115), ink: oklch(0.22, 0.035, 165), ember: FIRE, dusk: 0.25 },
  day: { paper: oklch(0.935, 0.045, 92), ink: oklch(0.24, 0.05, 150), ember: FIRE, dusk: 0 },
  mount: { paper: oklch(0.9, 0.04, 84), ink: oklch(0.2, 0.045, 160), ember: FIRE, dusk: 0.2 },
  // The voice out of heaven, and God speaking.
  light: {
    paper: oklch(0.97, 0.05, 98),
    ink: oklch(0.27, 0.08, 156),
    ember: oklch(0.62, 0.2, 36),
    dusk: 0.05,
  },
  evening: {
    paper: oklch(0.85, 0.07, 70),
    ink: oklch(0.2, 0.04, 150),
    ember: oklch(0.6, 0.2, 34),
    dusk: 0.35,
  },
  morning: { paper: oklch(0.95, 0.05, 95), ink: oklch(0.25, 0.055, 155), ember: FIRE, dusk: 0 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // The call by night.
  {
    art: "01-called",
    at: 0,
    tone: "night",
    cam: [
      [0, 0.3, 0.62, 1.4],
      [0.45, 0.47, 0.5, 1.3],
      [1, 0.5, 0.3, 1.5],
    ],
  },
  {
    art: "02-take",
    at: [4],
    tone: "night",
    cam: [
      [0, 0.45, 0.4, 1.3],
      [0.4, 0.73, 0.58, 1.8],
      [1, 0.73, 0.58, 1.9],
    ],
  },
  {
    art: "02-take",
    at: [5, "offer", -0.4],
    tone: "night",
    cam: [
      [0, 0.42, 0.38, 1.9],
      [1, 0.42, 0.4, 1.6],
    ],
  },
  // Three days to the mountain.
  {
    art: "03-early",
    at: [6],
    tone: "grey",
    cam: [
      [0, 0.75, 0.5, 1.5],
      [1, 0.3, 0.5, 1.4],
    ],
  },
  {
    art: "04-wood",
    at: [6, "clave", -0.3],
    tone: "grey",
    cam: [
      [0, 0.3, 0.6, 1.4],
      [1, 0.8, 0.6, 1.5],
    ],
  },
  {
    art: "05-went",
    at: [6, "went", -0.5],
    tone: "day",
    cam: [
      [0, 0.5, 0.6, 1.6],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "06-afar",
    at: [7, "lifted", -0.4],
    tone: "day",
    cam: [
      [0, 0.28, 0.5, 1.4],
      [1, 0.72, 0.42, 1.6],
    ],
  },
  {
    art: "07-abide",
    at: [8],
    tone: "day",
    cam: [
      [0, 0.25, 0.55, 1.5],
      [0.5, 0.6, 0.5, 1.4],
      [1, 0.75, 0.3, 1.5],
    ],
  },
  // The wood, the fire and the knife.
  {
    art: "08-laid",
    at: [10],
    tone: "day",
    cam: [
      [0, 0.4, 0.45, 1.3],
      [1, 0.58, 0.45, 1.6],
    ],
  },
  {
    art: "09-fire",
    at: [10, "fire", -0.8],
    tone: "day",
    cam: [
      [0, 0.45, 0.45, 1.2],
      [1, 0.8, 0.55, 1.5],
    ],
  },
  {
    art: "10-together",
    at: [10, "they", -0.3],
    tone: "day",
    cam: [
      [0, 0.45, 0.65, 1.4],
      [1, 0.6, 0.45, 1.1],
    ],
  },
  // Where is the lamb?
  {
    art: "11-myfather",
    at: [11],
    tone: "day",
    cam: [
      [0, 0.4, 0.5, 1.1],
      [1, 0.66, 0.4, 1.8],
    ],
  },
  {
    art: "11-myfather",
    at: [16],
    tone: "day",
    cam: [
      [0, 0.45, 0.8, 1.9],
      [0.5, 0.66, 0.4, 1.9],
      [1, 0.66, 0.38, 2.2],
    ],
  },
  {
    art: "12-provide",
    at: [17],
    tone: "day",
    cam: [
      [0, 0.5, 0.58, 1.6],
      [1, 0.7, 0.3, 1.3],
    ],
  },
  {
    art: "10-together",
    at: [19],
    tone: "day",
    cam: [
      [0, 0.6, 0.45, 1.2],
      [1, 0.78, 0.2, 1.6],
    ],
  },
  // The altar.
  {
    art: "13-altar",
    at: [20],
    tone: "mount",
    cam: [
      [0, 0.6, 0.55, 1.2],
      [1, 0.35, 0.5, 1.5],
    ],
  },
  {
    art: "14-order",
    at: [20, "laid", -0.3],
    tone: "mount",
    cam: [
      [0, 0.5, 0.5, 1.4],
      [1, 0.8, 0.68, 1.7],
    ],
  },
  {
    art: "15-bound",
    at: [20, "bound", -0.4],
    tone: "mount",
    cam: [
      [0, 0.62, 0.42, 1.6],
      [1, 0.55, 0.4, 1],
    ],
  },
  {
    art: "16-knife",
    at: [21],
    tone: "mount",
    cam: [
      [0, 0.4, 0.7, 1.3],
      [1, 0.62, 0.3, 1.5],
    ],
  },
  // Out of heaven.
  {
    art: "17-heaven",
    at: [22],
    tone: "light",
    cam: [
      [0, 0.65, 0.2, 1.5],
      [1, 0.52, 0.65, 1.6],
    ],
  },
  {
    art: "18-laynot",
    at: [27],
    tone: "light",
    cam: [
      [0, 0.6, 0.3, 1.4],
      [0.5, 0.5, 0.7, 1.6],
      [1, 0.62, 0.78, 1.7],
    ],
  },
  // The ram.
  {
    art: "19-ram",
    at: [28],
    tone: "mount",
    cam: [
      [0, 0.35, 0.6, 1.3],
      [1, 0.72, 0.22, 1.7],
    ],
  },
  {
    art: "20-instead",
    at: [28, "offered", -0.4],
    tone: "evening",
    cam: [
      [0, 0.62, 0.3, 1.5],
      [1, 0.47, 0.55, 1.3],
    ],
  },
  {
    art: "21-jireh",
    at: [29],
    tone: "evening",
    cam: [
      [0, 0.6, 0.7, 1.3],
      [1, 0.74, 0.28, 1.8],
    ],
  },
  // As the stars of the heaven.
  {
    art: "22-stars",
    at: [30],
    tone: "night",
    cam: [
      [0, 0.45, 0.6, 1.5],
      [1, 0.5, 0.35, 1.2],
    ],
  },
  {
    art: "22-stars",
    at: [33],
    tone: "night",
    cam: [
      [0, 0.5, 0.35, 1.2],
      [1, 0.7, 0.2, 1.8],
    ],
  },
  {
    art: "23-sand",
    at: [33, "sand", -0.6],
    tone: "night",
    cam: [
      [0, 0.5, 0.8, 1.5],
      [1, 0.65, 0.45, 1.3],
    ],
  },
  {
    art: "22-stars",
    at: [34],
    tone: "night",
    cam: [
      [0, 0.7, 0.2, 1.6],
      [1, 0.45, 0.58, 1.6],
    ],
  },
  // Home.
  {
    art: "24-returned",
    at: [35],
    tone: "morning",
    cam: [
      [0, 0.4, 0.58, 1.5],
      [1, 0.72, 0.5, 1.3],
    ],
  },
  {
    art: "25-told",
    at: [36],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.58, 1.5],
    ],
  },
  {
    art: "25-told",
    at: [38],
    tone: "morning",
    cam: [
      [0, 0.5, 0.58, 1.5],
      [1, 0.25, 0.58, 1.6],
    ],
  },
  {
    art: "25-told",
    at: [40],
    tone: "morning",
    cam: [
      [0, 0.6, 0.5, 1.3],
      [1, 0.83, 0.46, 2],
    ],
  },
  {
    art: "25-told",
    at: [41],
    tone: "morning",
    cam: [
      [0, 0.83, 0.46, 2],
      [1, 0.5, 0.5, 1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  4: 1.4,
  6: 2.4,
  7: 2,
  8: 1.6,
  10: 1.8,
  11: 2,
  17: 1,
  20: 2.4,
  21: 2.2,
  22: 1.6,
  28: 2,
  29: 2.2,
  30: 2.4,
  33: 1,
  34: 1,
  35: 2.6,
  36: 2.6,
  40: 1.4,
  41: 1,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  night: [
    [0, 0.6],
    [5, 0.6],
    [[0], 0.35],
    [[5, null, 0.3], 0.35],
    [[6], 0],
    [[29, null, 0.6], 0],
    [[30], 0.35],
    [[33, "sand", -0.6], 0.3],
    [[33, "sand", 0.4], 0.1],
    [[34], 0.3],
    [[34, null, 0.3], 0.3],
    [[35], 0],
  ],
  dry: [
    [[5, null, 0.6], 0],
    [[6], 0.3],
    [[19, null, 0.3], 0.3],
    [[20], 0.2],
    [[21, null, 0.3], 0.15],
    [[22], 0],
    [[27, null, 0.6], 0],
    [[28], 0.25],
    [[28, "offered", 0], 0.1],
    [[29, null, 0.3], 0.1],
    [[30], 0],
  ],
  unease: [
    [[5], 0],
    [[5, "offer", 0], 0.3],
    [[5, null, 0.3], 0.3],
    [[6], 0.1],
    [[10], 0.1],
    [[10, "fire", 0], 0.25],
    [[16, null, 0.3], 0.3],
    [[18], 0.15],
    [[20], 0.25],
    [[20, "bound", 0], 0.45],
    [[21, null, 0.3], 0.5],
    [[22], 0.2],
    [[22, "called", 0], 0],
  ],
  fire: [
    [[28, "offered", -0.4], 0],
    [[28, "offered", 0.4], 0.4],
    [[28, null, 0.3], 0.4],
    [[29], 0.15],
    [[29, null, 0.3], 0.1],
    [[30], 0],
  ],
  sea: [
    [[33, "sand", -0.6], 0],
    [[33, "sand", 0.4], 0.3],
    [[33, null, 0.3], 0.3],
    [[34], 0],
  ],
  green: [
    [[34, null, 0.6], 0],
    [[35], 0.35],
    [[41, null, 10], 0.3],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["stars", [0, "God", -0.3], 0.3, 0],
  ["light", [1], 0.3, 0],
  ["lyre-dark", [5, "offer", -0.3], 0.3, 0],
  ["creak", [6, "saddled", -0.2], 0.25, 0.3],
  ["knock", [6, "clave", 0], 0.35, -0.3],
  ["knock", [6, "clave", 0.7], 0.3, -0.3],
  ["steps", [6, "went", -0.3], 0.3, 0],
  ["gust", [7, "lifted", 0], 0.25, 0],
  ["lyre-dark", [7, "saw", 0], 0.25, 0],
  ["steps", [10, "they", -0.2], 0.3, 0],
  ["lyre-dark", [16, "where", -0.2], 0.3, 0],
  ["steps", [19], 0.3, 0],
  ["knock", [20, "built", 0], 0.3, -0.2],
  ["knock", [20, "built", 0.8], 0.25, -0.2],
  ["lyre-dark", [20, "bound", -0.3], 0.35, 0],
  ["sword", [21, "knife", -0.2], 0.3, 0.2],
  ["rise", [22], 0.3, 0],
  ["light", [22, "called", -0.4], 0.45, 0],
  ["choir", [23], 0.25, 0],
  ["breath", [27, null, 0.3], 0.3, 0],
  ["leaves", [28, "ram", -0.3], 0.3, 0.3],
  ["herd", [28, "ram", 0.2], 0.25, 0.3],
  ["burst", [28, "offered", -0.2], 0.35, 0],
  ["lyre-day", [29, "Jehovah-jireh", -0.2], 0.35, 0],
  ["light", [30, "called", -0.4], 0.4, 0],
  ["stars", [33, "stars", -0.3], 0.35, 0],
  ["choir", [34, "blessed", -0.3], 0.3, 0],
  ["steps", [35, "returned", -0.2], 0.3, -0.2],
  ["pipe", [36], 0.25, 0.2],
  ["steps", [36, "told", -0.3], 0.25, 0],
  ["lyre-day", [40, "Rebekah", -0.3], 0.35, 0.3],
  ["lyre-end", [41, null, 0.8], 0.9, 0],
];

export const GENESIS_22: Story = {
  folder: "genesis-22",
  cover: "10-together",
  lines,
  tones: TONES,
  god: TONES.light,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
