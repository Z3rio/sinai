// Exodus 14 in pictures and sounds, on the words of the King James Version: the camp by the sea,
// Pharaoh's chariots behind it, the pillar that comes between them, and the way through the sea.
// God is not shown: only the pillar of cloud and of fire.

import lines from "./exodus-14.json";
import {
  type At,
  BURN,
  INKED,
  LIGHT,
  type Scene,
  type Single,
  type Story,
  SWAY,
  WIND,
} from "./film";
import { oklch, type Tone } from "./press";

// The ink is the brown of the desert, as in Exodus 3, and the blue of the night at the sea. The
// second colour is the fire in the pillar; at daybreak it is the sun and the light in the cloud.
const FIRE = oklch(0.68, 0.21, 45);
const GOLD = oklch(0.8, 0.16, 80);

const TONES = {
  desert: {
    paper: oklch(0.93, 0.055, 82),
    ink: oklch(0.25, 0.045, 48),
    ember: FIRE,
    dusk: 0,
  },
  holy: {
    paper: oklch(0.975, 0.06, 90),
    ink: oklch(0.22, 0.05, 42),
    ember: FIRE,
    dusk: 0,
  },
  egypt: {
    paper: oklch(0.9, 0.045, 100),
    ink: oklch(0.2, 0.04, 60),
    ember: FIRE,
    dusk: 0.15,
  },
  evening: {
    paper: oklch(0.87, 0.06, 66),
    ink: oklch(0.19, 0.045, 28),
    ember: FIRE,
    dusk: 0.3,
  },
  night: {
    paper: oklch(0.78, 0.04, 262),
    ink: oklch(0.14, 0.04, 285),
    ember: FIRE,
    dusk: 0.5,
  },
  watch: {
    paper: oklch(0.83, 0.035, 238),
    ink: oklch(0.16, 0.04, 268),
    ember: FIRE,
    dusk: 0.35,
  },
  dawn: {
    paper: oklch(0.94, 0.07, 70),
    ink: oklch(0.24, 0.05, 45),
    ember: GOLD,
    dusk: 0.05,
  },
} satisfies Record<string, Tone>;

// Dust behind the chariots, and sparks out of the pillar.
const DUST: Scene["bits"] = [3, 0.06, 0.9, 0.16];
const SPARKS: Scene["bits"] = [4, 0.04, 0.6, 0.13];

// What God tells of (the camp, Pharaoh, the sea divided) is `told`, as in exodus-3.ts: it keeps its
// own colours while he speaks; the pillar and the man he speaks to turn to light.
// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // Out of Egypt, behind the pillar.
  {
    art: "08-highhand",
    at: 0,
    tone: "desert",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.55, 0.3, 1.5],
    ],
  },
  {
    art: "08-highhand",
    at: [1],
    tone: "desert",
    cam: [
      [0, 0.55, 0.3, 1.5],
      [1, 0.58, 0.18, 2.0],
    ],
  },
  // Between Migdol and the sea.
  {
    art: "01-camp",
    at: [1, "between", -0.3],
    tone: "desert",
    told: true,
    cam: [
      [0, 0.2, 0.3, 1.6],
      [1, 0.75, 0.55, 1.5],
    ],
  },
  {
    art: "01-camp",
    at: [1, "over", -0.3],
    tone: "desert",
    told: true,
    cam: [
      [0, 0.75, 0.55, 1.5],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  // What Pharaoh will say.
  {
    art: "04-told",
    at: [2],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.3, 0.45, 1.5],
    ],
  },
  {
    art: "03-entangled",
    at: [2, "They", -0.3],
    tone: "desert",
    told: true,
    cam: [
      [0, 0.5, 0.6, 1.8],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  {
    art: "05-chariot",
    at: [3],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.6, 0.5, 1.2],
      [1, 0.42, 0.42, 1.6],
    ],
  },
  {
    art: "06-sixhundred",
    at: [3, "and", -0.3],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.35, 0.7, 1.6],
      [1, 0.65, 0.4, 1.3],
    ],
  },
  {
    art: "02-moses",
    at: [3, "Egyptians", -0.8],
    tone: "desert",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.3, 0.4, 1.4],
    ],
  },
  // It was told the king.
  {
    art: "04-told",
    at: [5],
    tone: "egypt",
    cam: [
      [0, 0.75, 0.3, 1.8],
      [1, 0.35, 0.5, 1.4],
    ],
  },
  {
    art: "04-told",
    at: [5, "and", -0.3],
    tone: "egypt",
    cam: [
      [0, 0.35, 0.5, 1.4],
      [0.5, 0.5, 0.5, 1.3],
      [1, 0.72, 0.5, 1.5],
    ],
  },
  {
    art: "05-chariot",
    at: [7],
    tone: "egypt",
    cam: [
      [0, 0.3, 0.6, 1.5],
      [1, 0.62, 0.5, 1.8],
    ],
  },
  {
    art: "06-sixhundred",
    at: [8],
    tone: "egypt",
    cam: [
      [0, 0.72, 0.3, 1.7],
      [1, 0.5, 0.55, 1.0],
    ],
  },
  // He pursued; they went out with an high hand.
  {
    art: "07-pursued",
    at: [9],
    tone: "desert",
    bits: DUST,
    cam: [
      [0, 0.5, 0.6, 1.0],
      [1, 0.45, 0.7, 1.5],
    ],
  },
  {
    art: "08-highhand",
    at: [9, "went", -1.4],
    tone: "desert",
    cam: [
      [0, 0.35, 0.45, 1.7],
      [1, 0.6, 0.5, 1.4],
    ],
  },
  {
    art: "07-pursued",
    at: [10],
    tone: "desert",
    bits: DUST,
    cam: [
      [0, 0.6, 0.7, 1.7],
      [1, 0.58, 0.25, 1.5],
    ],
  },
  // Overtaken, by the sea.
  {
    art: "09-overtook",
    at: [10, "overtook", -0.4],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.52, 0.75, 1.7],
    ],
  },
  {
    art: "11-afraid",
    at: [11],
    tone: "evening",
    cam: [
      [0, 0.5, 0.6, 1.2],
      [1, 0.6, 0.3, 1.8],
    ],
  },
  {
    art: "12-cried",
    at: [11, "sore", -0.8],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.3, 0.5, 1.5],
    ],
  },
  {
    art: "12-cried",
    at: [13],
    tone: "evening",
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.55, 0.45, 1.5],
    ],
  },
  // What they left.
  {
    art: "exodus-3/13-letgo",
    at: [13, "wherefore", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.45, 1.5],
      [1, 0.5, 0.55, 1.1],
    ],
  },
  {
    art: "exodus-3/08-affliction",
    at: [14],
    tone: "egypt",
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.4, 0.6, 1.5],
    ],
  },
  {
    art: "11-afraid",
    at: [14, "For", -0.3],
    tone: "evening",
    cam: [
      [0, 0.55, 0.28, 2.0],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  // Stand still, and see.
  {
    art: "13-stand",
    at: [15],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.28, 0.45, 1.5],
    ],
  },
  {
    art: "13-stand",
    at: [16, "see", -0.3],
    tone: "evening",
    cam: [
      [0, 0.28, 0.45, 1.5],
      [1, 0.63, 0.35, 1.8],
    ],
  },
  {
    art: "09-overtook",
    at: [16, "for", -0.3],
    tone: "evening",
    cam: [
      [0, 0.15, 0.4, 1.7],
      [1, 0.85, 0.6, 1.6],
    ],
  },
  {
    art: "13-stand",
    at: [17],
    tone: "evening",
    cam: [
      [0, 0.65, 0.65, 1.7],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  // Go forward.
  {
    art: "02-moses",
    at: [18],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.28, 0.38, 1.6],
    ],
  },
  {
    art: "27-rod",
    at: [20],
    tone: "night",
    told: true,
    cam: [
      [0, 0.4, 0.5, 1.0],
      [1, 0.42, 0.35, 1.4],
    ],
  },
  {
    art: "17-divided",
    at: [20, "children", -0.9],
    tone: "night",
    told: true,
    cam: [
      [0, 0.5, 0.75, 1.6],
      [1, 0.5, 0.5, 1.2],
    ],
  },
  {
    art: "09-overtook",
    at: [21],
    tone: "evening",
    told: true,
    cam: [
      [0, 0.52, 0.75, 1.6],
      [1, 0.2, 0.45, 1.5],
    ],
  },
  {
    art: "06-sixhundred",
    at: [21, "get", -0.9],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.6, 0.6, 1.5],
      [1, 0.4, 0.6, 1.2],
    ],
  },
  {
    art: "01-camp",
    at: [22],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.7, 0.35, 1.8],
    ],
  },
  // The pillar goes behind them.
  {
    art: "28-moved",
    at: [23],
    tone: "evening",
    cam: [
      [0, 0.3, 0.6, 1.4],
      [1, 0.55, 0.3, 1.3],
    ],
  },
  {
    art: "28-moved",
    at: [23, "pillar", -0.6],
    tone: "evening",
    cam: [
      [0, 0.55, 0.3, 1.3],
      [1, 0.8, 0.45, 1.7],
    ],
  },
  // A cloud and darkness to them, light to these.
  {
    art: "14-pillar",
    at: [24],
    tone: "night",
    cut: INKED,
    spots: [[BURN, 0.53, 0.35, 0.2, 0.7, 0.02, 1.2]],
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.52, 0.4, 1.2],
    ],
  },
  {
    art: "14-pillar",
    at: [24, "cloud", -0.3],
    tone: "night",
    spots: [[BURN, 0.53, 0.35, 0.2, 0.7, 0.02, 1.2]],
    cam: [
      [0, 0.52, 0.4, 1.2],
      [1, 0.2, 0.55, 1.7],
    ],
  },
  {
    art: "14-pillar",
    at: [24, "but", -0.3],
    tone: "night",
    spots: [[BURN, 0.53, 0.35, 0.2, 0.7, 0.02, 1.2]],
    bits: SPARKS,
    cam: [
      [0, 0.2, 0.55, 1.7],
      [0.6, 0.7, 0.55, 1.6],
      [1, 0.78, 0.6, 1.6],
    ],
  },
  {
    art: "14-pillar",
    at: [24, "so", -0.2],
    tone: "night",
    spots: [[BURN, 0.53, 0.35, 0.2, 0.7, 0.02, 1.2]],
    cam: [
      [0, 0.78, 0.6, 1.6],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  // A strong east wind all that night.
  {
    art: "15-hand",
    at: [25],
    tone: "night",
    spots: [
      [WIND, 0.5, 0.6, 1, 0.6, 0.012, 1.1],
      [BURN, 0.04, 0.3, 0.06, 0.2, 0.02, 1.2],
    ],
    cam: [
      [0, 0.4, 0.55, 1.0],
      [1, 0.6, 0.4, 1.4],
    ],
  },
  {
    art: "16-wind",
    at: [25, "caused", -0.9],
    tone: "night",
    spots: [[WIND, 0.5, 0.5, 1, 0.8, 0.016, 1.4]],
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.55, 0.55, 1.1],
    ],
  },
  {
    art: "17-divided",
    at: [25, "made", -0.4],
    tone: "night",
    cam: [
      [0, 0.5, 0.8, 1.6],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  // A wall unto them.
  {
    art: "18-walls",
    at: [26],
    tone: "night",
    cam: [
      [0, 0.3, 0.45, 2.0],
      [1, 0.35, 0.6, 1.3],
    ],
  },
  {
    art: "18-walls",
    at: [26, "waters", -0.9],
    tone: "night",
    cam: [
      [0, 0.35, 0.6, 1.3],
      [1, 0.72, 0.35, 1.7],
    ],
  },
  {
    art: "19-followed",
    at: [27],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.25, 0.55, 1.5],
    ],
  },
  {
    art: "19-followed",
    at: [27, "even", -0.3],
    tone: "night",
    cam: [
      [0, 0.25, 0.55, 1.5],
      [1, 0.7, 0.45, 1.7],
    ],
  },
  // The morning watch.
  {
    art: "18-walls",
    at: [28],
    tone: "watch",
    cam: [
      [0, 0.2, 0.5, 1.5],
      [1, 0.35, 0.45, 1.2],
    ],
  },
  {
    art: "20-looked",
    at: [28, "looked", -0.9],
    tone: "watch",
    spots: [[BURN, 0.62, 0.25, 0.25, 0.5, 0.02, 1.2]],
    bits: SPARKS,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.6, 0.25, 1.6],
    ],
  },
  {
    art: "20-looked",
    at: [28, "troubled", -0.4],
    tone: "watch",
    bits: SPARKS,
    cam: [
      [0, 0.6, 0.25, 1.6],
      [1, 0.55, 0.72, 1.8],
    ],
  },
  {
    art: "21-wheels",
    at: [29],
    tone: "watch",
    cam: [
      [0, 0.3, 0.6, 1.3],
      [1, 0.72, 0.48, 1.6],
    ],
  },
  {
    art: "22-flee",
    at: [30],
    tone: "watch",
    cam: [
      [0, 0.5, 0.6, 1.0],
      [1, 0.55, 0.5, 1.6],
    ],
  },
  // That the waters may come again.
  {
    art: "27-rod",
    at: [31],
    tone: "watch",
    cam: [
      [0, 0.42, 0.4, 1.4],
      [1, 0.45, 0.5, 1.0],
    ],
  },
  {
    art: "22-flee",
    at: [32, "that", -0.3],
    tone: "watch",
    told: true,
    cam: [
      [0, 0.5, 0.5, 1.2],
      [1, 0.5, 0.2, 1.6],
    ],
  },
  // The sea returned to his strength.
  {
    art: "23-returned",
    at: [33],
    tone: "dawn",
    cut: LIGHT,
    rays: [0.58, 0.2, 0.08, 1],
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.4, 0.4, 1.2],
    ],
  },
  {
    art: "23-returned",
    at: [33, "and", -0.3],
    tone: "dawn",
    spots: [[SWAY, 0.7, 0.55, 0.6, 0.6, 0.008, 1.4]],
    rays: [0.58, 0.2, 0.08, 1],
    cam: [
      [0, 0.4, 0.4, 1.2],
      [1, 0.65, 0.45, 1.5],
    ],
  },
  {
    art: "23-returned",
    at: [33, "overthrew", -0.6],
    tone: "dawn",
    spots: [[SWAY, 0.7, 0.55, 0.6, 0.6, 0.01, 1.6]],
    cam: [
      [0, 0.65, 0.45, 1.5],
      [1, 0.68, 0.58, 2.1],
    ],
  },
  {
    art: "24-covered",
    at: [34],
    tone: "dawn",
    spots: [[SWAY, 0.5, 0.6, 1, 0.8, 0.008, 1]],
    cam: [
      [0, 0.6, 0.45, 1.6],
      [1, 0.3, 0.55, 1.4],
    ],
  },
  {
    art: "24-covered",
    at: [34, "there", -0.4],
    tone: "dawn",
    spots: [[SWAY, 0.5, 0.6, 1, 0.8, 0.008, 1]],
    cam: [
      [0, 0.3, 0.55, 1.4],
      [1, 0.5, 0.4, 1.0],
    ],
  },
  // But the children of Israel walked upon dry land.
  {
    art: "17-divided",
    at: [35],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.6, 1.5],
    ],
  },
  {
    art: "18-walls",
    at: [35, "and", -0.3],
    tone: "night",
    cam: [
      [0, 0.7, 0.35, 1.6],
      [1, 0.45, 0.55, 1.1],
    ],
  },
  // Saved, that day.
  {
    art: "25-shore",
    at: [36],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.3, 0.6, 1.5],
    ],
  },
  {
    art: "25-shore",
    at: [36, "and", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.3, 0.6, 1.5],
      [1, 0.75, 0.68, 1.8],
    ],
  },
  {
    art: "25-shore",
    at: [37],
    tone: "dawn",
    spots: [[BURN, 0.65, 0.3, 0.2, 0.5, 0.012, 1]],
    cam: [
      [0, 0.75, 0.68, 1.8],
      [1, 0.5, 0.5, 1.0],
    ],
  },
  {
    art: "26-believed",
    at: [37, "and", -0.3],
    tone: "dawn",
    spots: [[BURN, 0.6, 0.25, 0.3, 0.5, 0.012, 1]],
    cam: [
      [0, 0.5, 0.6, 1.5],
      [0.6, 0.6, 0.55, 1.1],
      [1, 0.6, 0.3, 1.4],
    ],
  },
];

// The quiet before a line, where it is not the usual.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.2,
  5: 2.4,
  7: 1.4,
  9: 1.6,
  11: 1.8,
  13: 1,
  15: 1.8,
  18: 2.2,
  20: 1.2,
  23: 2.6,
  24: 1.8,
  25: 2.4,
  26: 2,
  27: 1.8,
  28: 2.4,
  29: 1.2,
  31: 2,
  33: 2.6,
  34: 1.8,
  35: 2.6,
  36: 2.4,
  37: 1.6,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  dry: [
    [0, 0.7],
    [5, 0.7],
    [[0], 0.45],
    [[1, "between", 0], 0.25],
    [[4, null, 0.3], 0.35],
    [[5], 0.2],
    [[9], 0.45],
    [[11], 0.35],
    [[18], 0.25],
    [[23], 0.15],
    [[24], 0],
  ],
  sea: [
    [[1, "between", -0.3], 0],
    [[1, "between", 0.6], 0.4],
    [[1, null, 0.3], 0.4],
    [[2], 0],
    [[10, "overtook", -0.4], 0],
    [[10, "sea", 0], 0.35],
    [[11], 0.2],
    [[16, "see", 0], 0.35],
    [[17, null, 0.4], 0.3],
    [[20], 0.5],
    [[20, null, 0.3], 0.5],
    [[21], 0.15],
    [[22], 0.3],
    [[23], 0.3],
    [[25], 0.6],
    [[25, "caused", 0], 0.8],
    [[26], 0.5],
    [[27, null, 0.3], 0.4],
    [[30, null, 0.3], 0.5],
    [[33], 0.6],
    [[33, "and", 0], 0.65],
    [[34, "there", 0], 0.6],
    [[35], 0.35],
    [[36], 0.5],
    [[37, null, 3], 0.5],
  ],
  unease: [
    [[2], 0],
    [[2, "They", 0], 0.3],
    [[3, "Egyptians", -0.8], 0.3],
    [[3, null, 0], 0],
    [[5], 0],
    [[5, "and", 0], 0.35],
    [[9], 0.4],
    [[9, "went", -1.4], 0.15],
    [[10], 0.45],
    [[11, "sore", 0], 0.5],
    [[14, null, 0.3], 0.5],
    [[15], 0.2],
    [[17, null, 0.3], 0.1],
    [[21], 0.35],
    [[21, null, 0.3], 0.35],
    [[22], 0],
    [[27], 0],
    [[27, "and", 0], 0.4],
    [[30, null, 0.3], 0.5],
    [[32, "that", 0], 0.4],
    [[33, "overthrew", 0], 0.3],
    [[34, "there", 0], 0],
  ],
  night: [
    [[22, null, 0.3], 0],
    [[23], 0.3],
    [[24], 0.5],
    [[27, null, 0.3], 0.4],
    [[28, "looked", 0], 0.2],
    [[32, null, 0.3], 0.1],
    [[33], 0],
  ],
  fire: [
    [[24, "but", -0.3], 0],
    [[24, "but", 0.5], 0.5],
    [[24, "so", 0], 0.25],
    [[25], 0.15],
    [[25, "caused", 0], 0],
    [[28, "looked", -0.9], 0],
    [[28, "looked", 0], 0.55],
    [[28, null, 0.3], 0.4],
    [[29], 0.1],
    [[30], 0],
  ],
  deep: [
    [[25, "made", -0.4], 0],
    [[25, "made", 0.6], 0.4],
    [[26, "waters", 0], 0.6],
    [[27], 0.45],
    [[28], 0.5],
    [[28, "looked", -0.9], 0.2],
    [[29], 0.4],
    [[30], 0.5],
    [[31], 0.2],
    [[32, "that", 0], 0.5],
    [[33, "and", 0], 0.55],
    [[34], 0.7],
    [[34, "there", 0], 0.3],
    [[35], 0.45],
    [[35, null, 0.3], 0.45],
    [[36], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["crowd", 2.2, 0.3, 0],
  ["herd", 3.4, 0.3, -0.3],
  ["steps", [0], 0.3, 0.1],
  ["light", [0, null, 0.2], 0.3, 0],
  ["horn", [5, "and", -0.2], 0.3, 0],
  ["horn", [7, "and", -0.2], 0.3, -0.3],
  ["gate", [8], 0.3, 0],
  ["horn", [9, "pursued", -0.4], 0.3, 0.3],
  ["steps", [9, "went", -1.2], 0.3, 0],
  ["crowd", [9, "went", -0.4], 0.25, 0],
  ["horn", [10, "overtook", -0.6], 0.3, 0.3],
  ["crowd", [11, "sore", -0.4], 0.35, 0],
  ["crowd", [13], 0.3, -0.2],
  ["gate", [13, "wherefore", -0.2], 0.25, 0],
  ["hoe1", [14, "serve", -0.2], 0.3, -0.3],
  ["hoe2", [14, "saying,", 0], 0.25, 0.3],
  ["crowd", [14, "For", 0], 0.25, 0.2],
  ["light", [18, null, 0.2], 0.35, 0],
  ["rise", [20, "divide", -0.4], 0.3, 0],
  ["gust", [23], 0.3, 0],
  ["gust", [23, "pillar", -0.4], 0.3, 0.2],
  ["light", [24, "but", -0.3], 0.35, 0.3],
  ["gust", [25], 0.4, -0.3],
  ["gust", [25, "caused", -0.6], 0.5, -0.4],
  ["gust", [25, "strong", 0], 0.5, 0],
  ["rise", [25, "made", -0.6], 0.5, 0],
  ["steps", [26], 0.3, 0],
  ["crowd", [26, "went", 0], 0.2, 0],
  ["herd", [26, "upon", 0], 0.25, 0.2],
  ["horn", [27], 0.3, -0.3],
  ["light", [28, "looked", -0.6], 0.4, 0],
  ["thunder", [28, "troubled", -0.3], 0.5, 0],
  ["thunder-far", [29, "heavily:", 0], 0.4, 0.3],
  ["crowd", [30], 0.3, 0],
  ["light", [31, null, 0.2], 0.35, 0],
  ["burst", [33, "and", -0.2], 0.4, 0],
  ["splash", [33, "returned", 0.2], 0.3, 0.2],
  ["thunder", [33, "overthrew", -0.3], 0.35, 0],
  ["splash", [34, "covered", -0.2], 0.4, -0.2],
  ["steps", [35], 0.25, 0],
  ["lyre-day", [36], 0.4, 0],
  ["rise", [37, "and", -0.3], 0.3, 0],
  ["lyre-end", [37, null, 2.2], 0.9, 0],
];

export const EXODUS_14: Story = {
  folder: "exodus-14",
  cover: "17-divided",
  lines,
  tones: TONES,
  god: TONES.holy,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
