// Exodus 3 in pictures and sounds, on the words of the King James Version: Moses with the flock at
// Horeb, the bush that burns and is not consumed, and what is said to him out of it. God is not
// shown: only the fire. What he says is seen as he says it: Egypt, the land, the way out.

import lines from "./exodus-3.json";
import { type At, BURN, INKED, LIGHT, type Scene, type Single, type Story, SWAY } from "./film";
import { oklch, type Tone } from "./press";

// The ink is the brown of the desert. The second colour is the fire that does not consume; in what
// is promised it is the fruit of the land, the river that turns, and the gold they go out with.
const FIRE = oklch(0.68, 0.21, 45);
const GOLD = oklch(0.8, 0.16, 80);
const FRUIT = oklch(0.52, 0.19, 12);
const BLOOD = oklch(0.5, 0.2, 27);

const TONES = {
  desert: {
    paper: oklch(0.93, 0.055, 82),
    ink: oklch(0.25, 0.045, 48),
    ember: FIRE,
    dusk: 0,
  },
  near: {
    paper: oklch(0.94, 0.08, 74),
    ink: oklch(0.21, 0.045, 40),
    ember: FIRE,
    dusk: 0.2,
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
  night: {
    paper: oklch(0.78, 0.04, 262),
    ink: oklch(0.14, 0.04, 285),
    ember: FIRE,
    dusk: 0.5,
  },
  court: {
    paper: oklch(0.86, 0.05, 62),
    ink: oklch(0.17, 0.045, 35),
    ember: FIRE,
    dusk: 0.35,
  },
  land: {
    paper: oklch(0.95, 0.06, 105),
    ink: oklch(0.25, 0.055, 150),
    ember: FRUIT,
    dusk: 0,
  },
  honey: {
    paper: oklch(0.95, 0.065, 95),
    ink: oklch(0.25, 0.05, 120),
    ember: GOLD,
    dusk: 0,
  },
  wonders: {
    paper: oklch(0.72, 0.04, 258),
    ink: oklch(0.12, 0.045, 275),
    ember: BLOOD,
    dusk: 0.6,
  },
  dawn: {
    paper: oklch(0.94, 0.07, 70),
    ink: oklch(0.24, 0.05, 45),
    ember: GOLD,
    dusk: 0.05,
  },
} satisfies Record<string, Tone>;

// The bush in two drawings, alike but for the way the flames lean.
const FLAMES = { arts: ["03-bush", "03-bush-2"], speed: 3 };

// What God tells of (Egypt, the fathers, the land, the way out) is `told`: it keeps its own colours
// while he speaks; the mountain and the bush turn to light.
// As in genesis-3.ts: cam [how far through the scene, x, y, zoom]; spots [kind, x, y, width, height,
// amount, speed].
const SCENES: Scene[] = [
  // The backside of the desert.
  {
    art: "01-flock",
    at: 0,
    tone: "desert",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.42, 0.58, 1.5],
    ],
  },
  {
    art: "01-flock",
    at: [0, "and", -0.3],
    tone: "desert",
    cam: [
      [0, 0.45, 0.6, 1.6],
      [1, 0.62, 0.3, 1.8],
    ],
  },
  // A flame of fire.
  {
    art: "02-horeb",
    at: [1],
    tone: "desert",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.68, 0.6, 2.2],
    ],
  },
  {
    art: "04-looked",
    at: [1, "and", -0.3],
    tone: "near",
    cam: [
      [0, 0.3, 0.5, 1.6],
      [1, 0.5, 0.5, 1.2],
    ],
    spots: [[BURN, 0.72, 0.5, 0.3, 0.46, 0.03, 1.3]],
  },
  {
    art: "03-bush",
    at: [1, "burned", -0.2],
    tone: "near",
    round: FLAMES,
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.5, 0.5, 1.4],
    ],
  },
  {
    art: "04-looked",
    at: [2],
    tone: "near",
    cam: [
      [0, 0.3, 0.45, 1.8],
      [1, 0.6, 0.5, 1.3],
    ],
    spots: [[BURN, 0.72, 0.5, 0.3, 0.46, 0.03, 1.3]],
  },
  {
    art: "05-aside",
    at: [4],
    tone: "near",
    cam: [
      [0, 0.42, 0.6, 1.4],
      [1, 0.55, 0.42, 1.15],
    ],
    spots: [[BURN, 0.76, 0.18, 0.4, 0.36, 0.03, 1.3]],
  },
  // Moses, Moses.
  {
    art: "03-bush-3",
    at: [4, "God", -0.3],
    tone: "near",
    cam: [
      [0, 0.3, 0.5, 1.3],
      [0.5, 0.5, 0.45, 1.3],
      [1, 0.68, 0.45, 1.2],
    ],
    spots: [[BURN, 0.5, 0.42, 0.95, 0.85, 0.02, 1.2]],
  },
  {
    art: "24-small",
    at: [6],
    tone: "desert",
    cam: [
      [0, 0.5, 0.62, 1.3],
      [1, 0.52, 0.72, 2.0],
    ],
  },
  {
    art: "03-bush",
    at: [8],
    tone: "near",
    round: FLAMES,
    cam: [
      [0, 0.5, 0.45, 1.2],
      [1, 0.5, 0.5, 1.5],
    ],
  },
  {
    art: "06-shoes",
    at: [9, "put", -0.3],
    tone: "near",
    cam: [
      [0, 0.5, 0.42, 1.25],
      [1, 0.45, 0.4, 1.4],
    ],
  },
  // The God of thy father.
  {
    art: "03-bush",
    at: [10],
    tone: "near",
    round: FLAMES,
    cam: [
      [0, 0.5, 0.5, 1.5],
      [1, 0.5, 0.45, 1.15],
    ],
  },
  {
    art: "19-fathers",
    at: [11, "Abraham", -0.5],
    tone: "night",
    told: true,
    cam: [
      [0, 0.25, 0.6, 1.9],
      [0.5, 0.58, 0.55, 1.9],
      [1, 0.87, 0.4, 1.9],
    ],
  },
  {
    art: "07-hid",
    at: [12],
    tone: "near",
    cam: [
      [0, 0.55, 0.45, 1.0],
      [1, 0.4, 0.55, 1.6],
    ],
    spots: [[BURN, 0.75, 0.3, 0.46, 0.5, 0.03, 1.3]],
  },
  // I have surely seen.
  {
    art: "08-affliction",
    at: [14],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.4, 0.6, 1.5],
    ],
  },
  {
    art: "09-cry",
    at: [14, "and", -0.3],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.5, 0.4, 1.4],
      [1, 0.7, 0.35, 1.5],
    ],
  },
  {
    art: "22-sorrows",
    at: [14, "for", -0.3],
    tone: "night",
    told: true,
    cam: [
      [0, 0.45, 0.5, 1.1],
      [1, 0.42, 0.55, 1.4],
    ],
  },
  {
    art: "03-bush",
    at: [15],
    tone: "near",
    round: FLAMES,
    cam: [
      [0, 0.5, 0.3, 1.6],
      [1, 0.5, 0.55, 1.3],
    ],
  },
  {
    art: "13-letgo",
    at: [15, "and", -0.3],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.5, 0.55, 1.4],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  {
    art: "15-land",
    at: [15, "unto", -0.3],
    tone: "land",
    told: true,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  {
    art: "23-milk",
    at: [15, "flowing", -0.6],
    tone: "honey",
    told: true,
    cam: [
      [0, 0.38, 0.45, 1.5],
      [1, 0.3, 0.67, 1.5],
    ],
  },
  {
    art: "15-land",
    at: [15, "place", -0.6],
    tone: "land",
    told: true,
    cam: [
      [0, 0.25, 0.3, 2.2],
      [1, 0.8, 0.3, 2.2],
    ],
  },
  {
    art: "09-cry",
    at: [16],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.57, 0.35, 1.8],
    ],
  },
  {
    art: "08-affliction",
    at: [16, "and", -0.3],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.15, 0.35, 1.8],
      [1, 0.4, 0.5, 1.3],
    ],
  },
  // I will send thee.
  {
    art: "07-hid",
    at: [16, null, 0.1],
    tone: "near",
    cam: [
      [0, 0.4, 0.55, 1.6],
      [1, 0.42, 0.52, 1.4],
    ],
    spots: [[BURN, 0.75, 0.3, 0.46, 0.5, 0.03, 1.3]],
  },
  {
    art: "10-pharaoh",
    at: [17, "and", -0.3],
    tone: "court",
    told: true,
    cam: [
      [0, 0.5, 0.78, 2.2],
      [1, 0.5, 0.4, 1.5],
    ],
  },
  {
    art: "24-small",
    at: [18],
    tone: "desert",
    cam: [
      [0, 0.52, 0.72, 2.2],
      [1, 0.5, 0.45, 1.0],
    ],
  },
  // I will be with thee.
  {
    art: "03-bush",
    at: [20],
    tone: "near",
    round: FLAMES,
    cam: [
      [0, 0.5, 0.5, 1.25],
      [1, 0.5, 0.48, 1.0],
    ],
  },
  {
    art: "05-aside",
    at: [21, "and", -0.3],
    tone: "near",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.45, 0.55, 1.5],
    ],
    spots: [[BURN, 0.76, 0.18, 0.4, 0.36, 0.03, 1.3]],
  },
  {
    art: "17-token",
    at: [21, "When", -0.3],
    tone: "desert",
    told: true,
    cam: [
      [0, 0.5, 0.75, 1.7],
      [1, 0.66, 0.3, 1.5],
    ],
    spots: [[BURN, 0.68, 0.12, 0.25, 0.15, 0.03, 1.2]],
  },
  // What is his name?
  {
    art: "04-looked",
    at: [22],
    tone: "near",
    cam: [
      [0, 0.55, 0.5, 1.1],
      [1, 0.3, 0.45, 1.6],
    ],
    spots: [[BURN, 0.72, 0.5, 0.3, 0.46, 0.03, 1.3]],
  },
  {
    art: "11-elders",
    at: [23, "when", -0.3],
    tone: "night",
    told: true,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.45, 0.4, 1.5],
    ],
    spots: [[BURN, 0.6, 0.68, 0.1, 0.14, 0.03, 1.4]],
  },
  {
    art: "11-elders",
    at: [23, "they", -0.5],
    tone: "night",
    told: true,
    cam: [
      [0, 0.2, 0.5, 1.9],
      [1, 0.8, 0.45, 1.9],
    ],
    spots: [[BURN, 0.6, 0.68, 0.1, 0.14, 0.03, 1.4]],
  },
  {
    art: "24-small",
    at: [23, "what", -0.3],
    tone: "desert",
    cam: [
      [0, 0.52, 0.72, 2.0],
      [1, 0.5, 0.6, 1.4],
    ],
  },
  // I AM.
  {
    art: "03-bush-3",
    at: [24],
    tone: "near",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.5, 0.45, 1.5],
    ],
    spots: [[BURN, 0.5, 0.42, 0.95, 0.85, 0.02, 1.2]],
  },
  {
    art: "18-name",
    at: [24, null, 0.4],
    tone: "holy",
    cut: LIGHT,
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.5, 0.5, 1.0],
    ],
    spots: [[BURN, 0.5, 0.5, 1, 1, 0.02, 1.1]],
  },
  {
    art: "11-elders",
    at: [27],
    tone: "night",
    told: true,
    cam: [
      [0, 0.5, 0.45, 1.4],
      [1, 0.5, 0.5, 1.0],
    ],
    spots: [[BURN, 0.6, 0.68, 0.1, 0.14, 0.03, 1.4]],
  },
  {
    art: "18-name",
    at: [27, "AM", -0.4],
    tone: "holy",
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.5, 0.45, 1.4],
    ],
    spots: [[BURN, 0.5, 0.5, 1, 1, 0.02, 1.1]],
  },
  // My name for ever.
  {
    art: "07-hid",
    at: [28],
    tone: "near",
    cam: [
      [0, 0.42, 0.55, 1.5],
      [1, 0.55, 0.45, 1.0],
    ],
    spots: [[BURN, 0.75, 0.3, 0.46, 0.5, 0.03, 1.3]],
  },
  {
    art: "19-fathers",
    at: [29, "Abraham", -0.5],
    tone: "night",
    told: true,
    cam: [
      [0, 0.25, 0.6, 1.9],
      [0.5, 0.58, 0.55, 1.9],
      [1, 0.87, 0.4, 1.9],
    ],
  },
  {
    art: "26-generations",
    at: [29, "this", -0.3],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.38, 0.55, 1.5],
      [1, 0.7, 0.38, 1.5],
    ],
    rays: [0.82, 0.25, 0.12, 1],
  },
  // Go, and gather the elders.
  {
    art: "11-elders",
    at: [30],
    tone: "night",
    told: true,
    cam: [
      [0, 0.5, 0.45, 1.0],
      [1, 0.5, 0.5, 1.4],
    ],
    spots: [[BURN, 0.6, 0.68, 0.1, 0.14, 0.03, 1.4]],
  },
  {
    art: "02-horeb",
    at: [30, "The", -0.3],
    tone: "desert",
    cam: [
      [0, 0.4, 0.55, 1.5],
      [1, 0.68, 0.6, 2.2],
    ],
  },
  {
    art: "22-sorrows",
    at: [30, "surely", -0.5],
    tone: "night",
    told: true,
    cam: [
      [0, 0.45, 0.5, 1.3],
      [1, 0.5, 0.45, 1.3],
    ],
  },
  {
    art: "08-affliction",
    at: [30, "seen", -0.4],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.4, 0.6, 1.5],
      [1, 0.55, 0.45, 1.1],
    ],
  },
  {
    art: "13-letgo",
    at: [31],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.5, 0.55, 1.0],
      [1, 0.5, 0.42, 1.6],
    ],
  },
  {
    art: "15-land",
    at: [31, "unto", -0.3],
    tone: "land",
    told: true,
    cam: [
      [0, 0.8, 0.3, 2.2],
      [1, 0.25, 0.32, 2.2],
    ],
  },
  {
    art: "23-milk",
    at: [31, "flowing", -0.8],
    tone: "honey",
    told: true,
    cam: [
      [0, 0.5, 0.5, 1.0],
      [1, 0.4, 0.6, 1.4],
    ],
  },
  // Unto the king of Egypt.
  {
    art: "11-elders",
    at: [32],
    tone: "night",
    told: true,
    cam: [
      [0, 0.3, 0.5, 1.7],
      [1, 0.5, 0.45, 1.3],
    ],
    spots: [[BURN, 0.6, 0.68, 0.1, 0.14, 0.03, 1.4]],
  },
  {
    art: "27-before",
    at: [32, "and", -0.3],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.5, 0.8, 2.4],
      [1, 0.5, 0.45, 1.0],
    ],
  },
  {
    art: "10-pharaoh",
    at: [32, "ye", -0.6],
    tone: "court",
    told: true,
    cam: [
      [0, 0.5, 0.38, 1.8],
      [1, 0.5, 0.6, 1.3],
    ],
  },
  {
    art: "20-journey",
    at: [32, "now", -0.5],
    tone: "desert",
    told: true,
    cam: [
      [0, 0.5, 0.65, 1.5],
      [1, 0.57, 0.33, 2.2],
    ],
  },
  {
    art: "28-shut",
    at: [33],
    tone: "egypt",
    told: true,
    cam: [
      [0, 0.5, 0.8, 2.2],
      [1, 0.5, 0.45, 1.0],
    ],
  },
  // A mighty hand.
  {
    art: "12-wonders",
    at: [34],
    tone: "wonders",
    told: true,
    cut: INKED,
    cam: [
      [0, 0.4, 0.35, 1.2],
      [1, 0.62, 0.75, 1.9],
    ],
    spots: [[SWAY, 0.65, 0.82, 0.7, 0.3, 0.006, 0.8]],
    bits: [5, 0.14, 3.2, 0.3],
  },
  {
    art: "13-letgo",
    at: [34, "after", -0.5],
    tone: "dawn",
    told: true,
    cut: LIGHT,
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.5, 0.45, 1.0],
    ],
  },
  // Not empty.
  {
    art: "14-jewels",
    at: [35],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.4, 0.5, 1.0],
      [1, 0.58, 0.48, 1.5],
    ],
  },
  {
    art: "29-laden",
    at: [35, "when", -0.4],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.3, 0.45, 1.5],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  {
    art: "14-jewels",
    at: [36],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.5, 0.45, 1.3],
      [1, 0.6, 0.5, 2.0],
    ],
  },
  {
    art: "29-laden",
    at: [36, "ye", -0.5],
    tone: "dawn",
    told: true,
    cam: [
      [0, 0.2, 0.5, 1.8],
      [1, 0.6, 0.35, 1.2],
    ],
  },
  {
    art: "24-small",
    at: [36, null, 1.6],
    tone: "desert",
    cam: [
      [0, 0.52, 0.7, 1.8],
      [1, 0.5, 0.45, 1.0],
    ],
  },
];

// The quiet before a line, where it is not the usual.
const HOLD: Record<number, number> = {
  0: 6,
  1: 1.6,
  2: 1.4,
  4: 1.6,
  5: 1.8,
  6: 1.6,
  8: 1.4,
  10: 2,
  12: 1.6,
  13: 2.2,
  15: 1.4,
  16: 1.6,
  17: 1.4,
  18: 2.6,
  20: 1.8,
  22: 2.6,
  24: 2.4,
  25: 2.2,
  26: 3,
  28: 2.4,
  30: 1.8,
  31: 1.2,
  32: 1.4,
  33: 1.4,
  34: 1.4,
  35: 1.6,
  36: 1.2,
};
const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  dry: [
    [0, 0.8],
    [5, 0.8],
    [[0], 0.5],
    [[1, "and", 0], 0.4],
    [[4, "God", 0], 0.25],
    [[13, null, 0.4], 0.25],
    [[14], 0.06],
    [[17, null, 0.4], 0.06],
    [[18], 0.4],
    [[19, null, 0.4], 0.4],
    [[20], 0.2],
    [[23, "when", 0], 0.06],
    [[23, "what", -0.3], 0.06],
    [[23, "what", 0.4], 0.4],
    [[24], 0.2],
    [[24, null, 0.4], 0],
    [[32, "now", -0.5], 0],
    [[32, "now", 0.4], 0.4],
    [[32, null, 0.4], 0.4],
    [[33], 0],
    [[36, null, 1.6], 0],
    [[36, null, 3], 0.6],
    [[36, null, 9], 0.6],
  ],
  fire: [
    [[0, null, 0.4], 0],
    [[1], 0.15],
    [[1, "and", 0], 0.45],
    [[3, null, 0.4], 0.45],
    [[4], 0.5],
    [[5], 0.35],
    [[13, null, 0.4], 0.35],
    [[14], 0],
    [[14, null, 0.4], 0],
    [[15], 0.4],
    [[15, "and", -0.3], 0.4],
    [[15, "and", 0.4], 0],
    [[16, null, 0.1], 0],
    [[17], 0.35],
    [[17, "and", 0.4], 0.1],
    [[18], 0.3],
    [[21, "When", 0], 0.3],
    [[21, null, 0.4], 0.2],
    [[23, "when", 0], 0.1],
    [[23, "what", 0], 0.3],
    [[24, null, 0.4], 0.6],
    [[25], 0.4],
    [[26, null, 0.4], 0.5],
    [[27], 0.12],
    [[27, "AM", 0], 0.5],
    [[29, "Abraham", -0.5], 0.4],
    [[29, "Abraham", 0.3], 0.12],
    [[35], 0.05],
    [[36, null, 1.6], 0.05],
    [[36, null, 3], 0.4],
    [[36, null, 9], 0.4],
  ],
  unease: [
    [[13, null, 0.4], 0],
    [[14], 0.4],
    [[14, null, 0.4], 0.4],
    [[15], 0],
    [[15, null, 0.4], 0],
    [[16], 0.4],
    [[16, null, 0.1], 0.4],
    [[17], 0],
    [[17, "and", -0.3], 0],
    [[17, "and", 0.5], 0.3],
    [[17, null, 0.4], 0.3],
    [[18], 0],
    [[30, "surely", -0.5], 0],
    [[30, "surely", 0.4], 0.35],
    [[30, null, 0.4], 0.35],
    [[31], 0],
    [[32, "and", -0.3], 0],
    [[32, "and", 0.5], 0.3],
    [[32, "now", -0.5], 0.3],
    [[32, "now", 0.4], 0],
    [[32, null, 0.4], 0],
    [[33], 0.4],
    [[34, "after", -0.5], 0.5],
    [[34, "after", 0.4], 0],
  ],
  night: [
    [[11, "Abraham", -0.5], 0],
    [[11, "Abraham", 0.4], 0.45],
    [[11, null, 0.4], 0.45],
    [[12], 0],
    [[23, "when", -0.3], 0],
    [[23, "when", 0.5], 0.4],
    [[23, "what", -0.3], 0.4],
    [[23, "what", 0.4], 0],
    [[26, null, 0.4], 0],
    [[27], 0.35],
    [[27, "AM", -0.4], 0.35],
    [[27, "AM", 0.3], 0],
    [[29, "Abraham", -0.5], 0],
    [[29, "Abraham", 0.4], 0.45],
    [[29, "this", 0], 0.2],
    [[30], 0.4],
    [[30, "The", 0], 0.15],
    [[30, "surely", 0], 0.35],
    [[30, "seen", 0], 0],
    [[31, null, 0.4], 0],
    [[32], 0.35],
    [[32, "and", 0.3], 0],
  ],
  green: [
    [[15, "unto", -0.3], 0],
    [[15, "unto", 0.5], 0.55],
    [[15, null, 0.4], 0.55],
    [[16], 0],
    [[31, "unto", -0.3], 0],
    [[31, "unto", 0.5], 0.55],
    [[31, null, 0.4], 0.55],
    [[32], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["herd", 2.4, 0.35, -0.2],
  ["steps", [0, "and", 0], 0.3, 0.1],
  ["light", [1, "appeared", -1.4], 0.3, 0],
  ["gust", [1, "behold", -0.3], 0.3, 0],
  ["steps", [3, "why", -0.4], 0.25, 0],
  ["steps", [4], 0.3, 0],
  ["light", [4, null, 0.2], 0.4, 0],
  ["rise", [9, "holy", -0.4], 0.3, 0],
  ["stars", [11, "Abraham", -0.3], 0.25, 0],
  ["hoe1", [14, "affliction", -0.2], 0.3, -0.3],
  ["hoe3", [14, "people", 0.2], 0.25, 0.3],
  ["hoe2", [14, "taskmasters", -0.2], 0.3, 0.2],
  ["gate", [15, "and", -0.2], 0.3, 0],
  ["lyre-day", [15, "flowing", -0.6], 0.4, 0],
  ["hoe1", [16, "cry", -0.2], 0.3, -0.2],
  ["hoe2", [16, "oppression", -0.2], 0.3, 0.2],
  ["horn", [21, "When", 0.2], 0.25, 0],
  ["crowd", [21, "ye", -0.2], 0.25, 0],
  ["light", [24, null, 0.2], 0.35, 0],
  ["rise", [26, null, 0.3], 0.3, 0],
  ["light", [27, "AM", -1], 0.35, 0],
  ["stars", [29, "Abraham", -0.3], 0.25, 0],
  ["lyre-day", [29, "this", -0.3], 0.4, 0],
  ["hoe3", [30, "seen", 0], 0.25, 0.2],
  ["gate", [31], 0.3, 0],
  ["crowd", [31, "bring", 0], 0.25, 0],
  ["lyre-day", [31, "flowing", -0.8], 0.4, 0],
  ["steps", [32, "and", 0], 0.3, 0],
  ["steps", [32, "now", 0], 0.25, 0.1],
  ["shut", [33, "not", -0.9], 0.6, 0],
  ["thunder", [34, "smite", -0.3], 0.5, 0],
  ["thunder-far", [34, "wonders", 0.6], 0.4, 0.3],
  ["gate", [34, "after", -0.5], 0.4, 0],
  ["crowd", [34, null, 0.2], 0.3, 0],
  ["steps", [35, "when", -0.2], 0.3, 0],
  ["herd", [36, "ye", 0], 0.25, -0.2],
  ["lyre-end", [36, null, 2.2], 0.9, 0],
];

export const EXODUS_3: Story = {
  folder: "exodus-3",
  cover: "03-bush",
  lines,
  tones: TONES,
  god: TONES.holy,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
