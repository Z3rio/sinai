// 1 Kings 19 in pictures and sounds, on the words of the King James Version: Jezebel's word
// sent after Elijah, his flight into the wilderness, the juniper tree, the cake on the coals and
// the cruse of water, forty days to Horeb, the wind, the earthquake and the fire, the still small
// voice, and his mantle cast upon Elisha at the plough. God is not shown, and neither is the
// angel: there is only light. Jezebel is her messenger at the door. The slain and the swords are
// told over places, and the oxen are not shown slain.

import lines from "./1-kings-19.json";
import type { At, Scene, Single, Story } from "./film";
import { oklch, type Tone } from "./press";

// The second colour is the red of Elijah's mantle, and only ever the mantle: on him in the
// wilderness, over his face in the mouth of the cave, and at last on Elisha's shoulders.
const MANTLE = oklch(0.52, 0.17, 32);

const TONES = {
  plain: { paper: oklch(0.93, 0.055, 86), ink: oklch(0.24, 0.045, 58), ember: MANTLE, dusk: 0 },
  // While the LORD speaks.
  holy: { paper: oklch(0.975, 0.06, 92), ink: oklch(0.23, 0.045, 55), ember: MANTLE, dusk: 0 },
  dusk: { paper: oklch(0.86, 0.07, 62), ink: oklch(0.2, 0.045, 28), ember: MANTLE, dusk: 0.3 },
  // Jezebel's word, and those who seek his life.
  threat: { paper: oklch(0.8, 0.06, 32), ink: oklch(0.16, 0.04, 20), ember: MANTLE, dusk: 0.45 },
  night: { paper: oklch(0.76, 0.045, 262), ink: oklch(0.15, 0.04, 268), ember: MANTLE, dusk: 0.5 },
  dawn: { paper: oklch(0.9, 0.06, 62), ink: oklch(0.21, 0.045, 30), ember: MANTLE, dusk: 0.22 },
  // What is told of and not seen: the altars thrown down, the prophets gone.
  memory: { paper: oklch(0.8, 0.045, 250), ink: oklch(0.17, 0.04, 262), ember: MANTLE, dusk: 0.45 },
  cave: { paper: oklch(0.85, 0.04, 78), ink: oklch(0.17, 0.035, 55), ember: MANTLE, dusk: 0.3 },
  storm: { paper: oklch(0.82, 0.025, 240), ink: oklch(0.18, 0.03, 250), ember: MANTLE, dusk: 0.35 },
  blaze: { paper: oklch(0.86, 0.1, 58), ink: oklch(0.17, 0.04, 28), ember: MANTLE, dusk: 0.3 },
  // After the fire.
  still: { paper: oklch(0.965, 0.035, 95), ink: oklch(0.26, 0.04, 62), ember: MANTLE, dusk: 0 },
  field: { paper: oklch(0.92, 0.06, 96), ink: oklch(0.24, 0.05, 140), ember: MANTLE, dusk: 0.05 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Ahab's house, and what Elijah had done on Carmel.
  {
    art: "01-palace",
    at: 0,
    tone: "dusk",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.68, 0.4, 1.35],
    ],
  },
  {
    art: "02-carmel",
    at: [0, "all", -0.3],
    tone: "memory",
    cam: [
      [0, 0.47, 0.3, 1.5],
      [1, 0.55, 0.6, 1.3],
    ],
  },
  // Jezebel is her messenger.
  {
    art: "03-messenger",
    at: [1],
    tone: "dusk",
    cam: [
      [0, 0.45, 0.55, 1.4],
      [1, 0.6, 0.5, 1.2],
    ],
  },
  {
    art: "04-doorway",
    at: [2],
    tone: "threat",
    cam: [
      [0, 0.6, 0.5, 1.05],
      [1, 0.75, 0.48, 1.5],
    ],
  },
  {
    art: "01-palace",
    at: [2, "if", -0.2],
    tone: "threat",
    cam: [
      [0, 0.75, 0.32, 1.6],
      [1, 0.7, 0.38, 1.3],
    ],
  },
  // He goes for his life.
  {
    art: "05-flee",
    at: [3],
    tone: "night",
    cam: [
      [0, 0.7, 0.4, 1.2],
      [1, 0.55, 0.52, 1.5],
    ],
  },
  {
    art: "06-beersheba",
    at: [3, "came", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.35, 0.5, 1.25],
      [1, 0.7, 0.5, 1.4],
    ],
  },
  // The wilderness, and the juniper tree.
  {
    art: "07-wilderness",
    at: [4],
    tone: "plain",
    cam: [
      [0, 0.55, 0.5, 1],
      [1, 0.72, 0.48, 1.5],
    ],
  },
  {
    art: "08-juniper",
    at: [4, "came", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.58, 0.55, 1.4],
    ],
  },
  {
    art: "08-juniper",
    at: [5],
    tone: "plain",
    cam: [
      [0, 0.58, 0.58, 1.5],
      [1, 0.58, 0.6, 1.8],
    ],
  },
  // The angel is light and a touch.
  {
    art: "09-slept",
    at: [6],
    tone: "night",
    cam: [
      [0, 0.55, 0.45, 1],
      [1, 0.35, 0.58, 1.4],
    ],
  },
  {
    art: "10-touch",
    at: [6, "behold", -0.3],
    tone: "night",
    cam: [
      [0, 0.7, 0.25, 1.3],
      [1, 0.38, 0.58, 1.5],
    ],
  },
  {
    art: "11-cake",
    at: [8, "behold", -0.2],
    tone: "night",
    cam: [
      [0, 0.45, 0.58, 1.1],
      [1, 0.75, 0.52, 1.1],
    ],
  },
  {
    art: "12-ate",
    at: [8, "did", -0.8],
    tone: "night",
    cam: [
      [0, 0.55, 0.55, 1.2],
      [1, 0.55, 0.58, 1.5],
    ],
  },
  {
    art: "09-slept",
    at: [8, "laid", -0.3],
    tone: "night",
    cam: [
      [0, 0.3, 0.6, 1.5],
      [1, 0.45, 0.5, 1.1],
    ],
  },
  // The second time.
  {
    art: "10-touch",
    at: [9],
    tone: "night",
    cam: [
      [0, 0.35, 0.6, 1.6],
      [1, 0.55, 0.4, 1.15],
    ],
  },
  {
    art: "11-cake",
    at: [9, null, 0.3],
    tone: "night",
    cam: [
      [0, 0.76, 0.5, 1],
      [1, 0.5, 0.55, 1.2],
    ],
  },
  {
    art: "07-wilderness",
    at: [10, "because", -0.2],
    tone: "night",
    cam: [
      [0, 0.75, 0.5, 1.5],
      [1, 0.55, 0.5, 1],
    ],
  },
  // Forty days and forty nights.
  {
    art: "12-ate",
    at: [11],
    tone: "dawn",
    cam: [
      [0, 0.55, 0.58, 1.5],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "07-wilderness",
    at: [11, "went", -0.3],
    tone: "plain",
    cam: [
      [0, 0.6, 0.5, 1.3],
      [1, 0.78, 0.46, 1.7],
    ],
  },
  {
    art: "13-nights",
    at: [11, "forty", -0.2],
    tone: "night",
    cam: [
      [0, 0.45, 0.55, 1.2],
      [1, 0.52, 0.48, 1.4],
    ],
  },
  {
    art: "14-horeb",
    at: [11, "Horeb", -0.1],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.7, 1.4],
      [1, 0.5, 0.45, 1],
    ],
  },
  // The cave, and the word of the LORD.
  {
    art: "15-cave",
    at: [12],
    tone: "dusk",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.33, 0.4, 1.4],
    ],
  },
  {
    art: "16-night",
    at: [12, "lodged", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.42, 0.5, 1.3],
    ],
  },
  {
    art: "17-word",
    at: [12, "behold", -0.3],
    tone: "cave",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.5, 1.5],
    ],
  },
  // What he tells of is seen as places.
  {
    art: "16-night",
    at: [15],
    tone: "cave",
    cam: [
      [0, 0.42, 0.5, 1.3],
      [1, 0.42, 0.48, 1.5],
    ],
  },
  {
    art: "18-thrown",
    at: [15, "thrown", -0.3],
    tone: "memory",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.62, 0.52, 1.4],
    ],
  },
  {
    art: "19-silent",
    at: [15, "slain", -0.3],
    tone: "memory",
    cam: [
      [0, 0.55, 0.55, 1.2],
      [1, 0.75, 0.65, 1.5],
    ],
  },
  {
    art: "16-night",
    at: [15, "even", -0.5],
    tone: "cave",
    cam: [
      [0, 0.42, 0.5, 1.6],
      [1, 0.42, 0.48, 1.85],
    ],
  },
  {
    art: "01-palace",
    at: [15, "seek", -0.5],
    tone: "threat",
    cam: [
      [0, 0.6, 0.45, 1.2],
      [1, 0.75, 0.35, 1.5],
    ],
  },
  {
    art: "17-word",
    at: [16],
    tone: "cave",
    cam: [
      [0, 0.55, 0.5, 1.5],
      [1, 0.52, 0.42, 1.15],
    ],
  },
  // The wind, the earthquake and the fire, seen from the cave's mouth.
  {
    art: "14-horeb",
    at: [18],
    tone: "storm",
    cam: [
      [0, 0.5, 0.36, 1.2],
      [1, 0.5, 0.33, 1.45],
    ],
  },
  {
    art: "21-wind",
    at: [18, "great", -0.4],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.45, 0.45, 1.25],
    ],
  },
  {
    art: "21-wind",
    at: [18, "brake", -0.3],
    tone: "storm",
    cam: [
      [0, 0.65, 0.4, 1.5],
      [1, 0.45, 0.5, 1.5],
    ],
  },
  {
    art: "22-quake",
    at: [18, "after", -0.3],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.55, 1.35],
    ],
  },
  {
    art: "23-fire",
    at: [19, "fire", -0.4],
    tone: "blaze",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.42, 1.3],
    ],
  },
  // A still small voice.
  {
    art: "24-still",
    at: [19, "fire:", 0.5],
    tone: "still",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.5, 1.15],
    ],
  },
  {
    art: "25-wrapped",
    at: [20, "when", -0.2],
    tone: "still",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.4, 1.3],
    ],
  },
  {
    art: "26-entering",
    at: [20, "went", -0.3],
    tone: "still",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.48, 0.6, 1.3],
    ],
  },
  {
    art: "20-mouth",
    at: [20, "And,", -0.3],
    tone: "still",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.64, 0.32, 1.5],
    ],
  },
  {
    art: "26-entering",
    at: [21],
    tone: "still",
    cam: [
      [0, 0.48, 0.6, 1.3],
      [1, 0.48, 0.62, 1.5],
    ],
  },
  {
    art: "18-thrown",
    at: [23, "thrown", -0.3],
    tone: "memory",
    cam: [
      [0, 0.62, 0.52, 1.4],
      [1, 0.55, 0.5, 1.15],
    ],
  },
  {
    art: "19-silent",
    at: [23, "slain", -0.3],
    tone: "memory",
    cam: [
      [0, 0.78, 0.68, 1.6],
      [1, 0.6, 0.55, 1.2],
    ],
  },
  {
    art: "25-wrapped",
    at: [23, "even", -0.5],
    tone: "still",
    cam: [
      [0, 0.5, 0.42, 1.3],
      [1, 0.5, 0.4, 1.5],
    ],
  },
  {
    art: "20-mouth",
    at: [23, "seek", -0.5],
    tone: "still",
    cam: [
      [0, 0.64, 0.32, 1.5],
      [1, 0.5, 0.5, 1],
    ],
  },
  // The way back, and three to anoint.
  {
    art: "26-entering",
    at: [24],
    tone: "still",
    cam: [
      [0, 0.48, 0.6, 1.2],
      [1, 0.5, 0.5, 1],
    ],
  },
  {
    art: "07-wilderness",
    at: [25],
    tone: "plain",
    cam: [
      [0, 0.7, 0.5, 1.4],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  {
    art: "27-oil",
    at: [25, "anoint", -0.3],
    tone: "plain",
    cam: [
      [0, 0.32, 0.5, 1],
      [1, 0.62, 0.45, 1.15],
    ],
    told: true,
  },
  {
    art: "01-palace",
    at: [26],
    tone: "dusk",
    cam: [
      [0, 0.55, 0.5, 1.1],
      [1, 0.7, 0.38, 1.35],
    ],
    told: true,
  },
  {
    art: "29-field",
    at: [26, "Elisha", -0.3],
    tone: "field",
    cam: [
      [0, 0.3, 0.6, 1.3],
      [1, 0.65, 0.38, 1.3],
    ],
    told: true,
  },
  // The swords are a cloud coming over the land.
  {
    art: "02-carmel",
    at: [27],
    tone: "storm",
    cam: [
      [0, 0.35, 0.3, 1.2],
      [1, 0.45, 0.28, 1.5],
    ],
    told: true,
  },
  {
    art: "01-palace",
    at: [27, "slay:", 0.5],
    tone: "threat",
    cam: [
      [0, 0.5, 0.25, 1.3],
      [1, 0.75, 0.3, 1.5],
    ],
    told: true,
  },
  // Seven thousand left.
  {
    art: "28-lamps",
    at: [28],
    tone: "night",
    cam: [
      [0, 0.3, 0.55, 1.4],
      [1, 0.7, 0.6, 1.4],
    ],
    told: true,
  },
  {
    art: "28-lamps",
    at: [28, "all", -0.3],
    tone: "night",
    cam: [
      [0, 0.6, 0.55, 1.35],
      [1, 0.5, 0.45, 1],
    ],
    told: true,
  },
  // Elisha at the plough, and the mantle.
  {
    art: "14-horeb",
    at: [29],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.7, 1.5],
      [1, 0.5, 0.55, 1],
    ],
  },
  {
    art: "29-field",
    at: [29, "found", -0.3],
    tone: "field",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.45, 0.5, 1.2],
    ],
  },
  {
    art: "29-field",
    at: [29, "twelve", -0.3],
    tone: "field",
    cam: [
      [0, 0.35, 0.55, 1.5],
      [1, 0.7, 0.35, 1.5],
    ],
  },
  {
    art: "30-elisha",
    at: [29, "twelfth", -1.1],
    tone: "field",
    cam: [
      [0, 0.35, 0.45, 1.1],
      [1, 0.3, 0.4, 1.25],
    ],
  },
  {
    art: "31-cast",
    at: [29, "Elijah", -0.3],
    tone: "field",
    cam: [
      [0, 0.8, 0.42, 1.3],
      [1, 0.25, 0.45, 1.3],
    ],
  },
  {
    art: "32-ran",
    at: [30],
    tone: "field",
    cam: [
      [0, 0.3, 0.5, 1.2],
      [1, 0.75, 0.45, 1.35],
    ],
  },
  {
    art: "33-leave",
    at: [31],
    tone: "field",
    cam: [
      [0, 0.32, 0.45, 1.2],
      [1, 0.7, 0.47, 1.5],
    ],
  },
  {
    art: "33-leave",
    at: [32],
    tone: "field",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.28, 0.42, 1.4],
    ],
  },
  // The oxen are not shown slain: the feast is a fire and the people eating.
  {
    art: "32-ran",
    at: [34],
    tone: "dusk",
    cam: [
      [0, 0.7, 0.48, 1.3],
      [1, 0.3, 0.5, 1.3],
    ],
  },
  {
    art: "34-feast",
    at: [34, "slew", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.47, 0.45, 1],
      [1, 0.47, 0.55, 1.4],
    ],
  },
  {
    art: "34-feast",
    at: [34, "gave", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.25, 0.68, 1.5],
      [1, 0.75, 0.68, 1.5],
    ],
  },
  {
    art: "35-followed",
    at: [34, "Then", -0.4],
    tone: "dawn",
    cam: [
      [0, 0.4, 0.6, 1.2],
      [0.3, 0.64, 0.52, 1.25],
      [1, 0.66, 0.48, 1.35],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 2.2,
  2: 1.2,
  3: 2.6,
  4: 2.4,
  5: 1.4,
  6: 2.8,
  7: 1.2,
  8: 1.6,
  9: 2.6,
  10: 1.2,
  11: 2.2,
  12: 2.8,
  13: 1.6,
  14: 2,
  15: 1,
  16: 2.4,
  17: 1,
  18: 2.4,
  19: 1.6,
  20: 4,
  21: 1.8,
  22: 2,
  23: 1,
  24: 2.6,
  25: 1.2,
  26: 1.4,
  27: 1.6,
  28: 1.8,
  29: 3,
  30: 1.8,
  31: 1,
  32: 1.4,
  33: 0.9,
  34: 2.4,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // Evening over the king's house, and at the end over the feast.
  dusk: [
    [0, 0.4],
    [5, 0.4],
    [[0], 0.25],
    [[1, null, 0.3], 0.25],
    [[2], 0.1],
    [[2, null, 0.3], 0.1],
    [[3], 0],
    [[11, null, 0.6], 0],
    [[12], 0.25],
    [[12, "lodged", 0], 0],
    [[33, null, 0.6], 0],
    [[34], 0.3],
    [[34, "Then", -0.3], 0.3],
    [[34, "Then", 0.6], 0],
  ],
  // Jezebel's word.
  unease: [
    [[1, null, 0.3], 0],
    [[2], 0.3],
    [[2, null, 0.3], 0.3],
    [[3], 0.15],
    [[3, "came", 0], 0],
    [[15, "seek", -0.5], 0],
    [[15, "seek", 0.3], 0.2],
    [[15, null, 0.3], 0.2],
    [[16], 0],
    [[26, null, 0.6], 0],
    [[27], 0.2],
    [[27, null, 0.3], 0.2],
    [[28], 0],
  ],
  night: [
    [[2, null, 0.6], 0],
    [[3], 0.3],
    [[3, "came", -0.3], 0.3],
    [[3, "came", 0.6], 0],
    [[5, null, 0.6], 0],
    [[6], 0.35],
    [[10, null, 0.3], 0.35],
    [[11], 0.1],
    [[11, "went", 0], 0],
    [[11, "forty", -0.2], 0],
    [[11, "forty", 0.5], 0.3],
    [[11, "Horeb", -0.1], 0.3],
    [[11, "Horeb", 0.6], 0],
    [[12, "lodged", -0.3], 0],
    [[12, "lodged", 0.6], 0.3],
    [[12, "behold", 0], 0],
    [[27, null, 0.6], 0],
    [[28], 0.25],
    [[28, null, 0.3], 0.25],
    [[29], 0],
  ],
  // The wind over the wilderness.
  dry: [
    [[3, "came", -0.3], 0],
    [[3, "came", 0.8], 0.25],
    [[3, null, 0.3], 0.25],
    [[4], 0.35],
    [[4, null, 0.3], 0.35],
    [[5], 0.15],
    [[5, null, 0.6], 0.15],
    [[6], 0.08],
    [[10, null, 0.3], 0.08],
    [[11, "went", -0.3], 0.08],
    [[11, "went", 0.5], 0.3],
    [[11, "forty", -0.2], 0.3],
    [[11, "forty", 0.5], 0.1],
    [[11, "Horeb", -0.1], 0.1],
    [[11, "Horeb", 0.7], 0.3],
    [[12], 0.2],
    [[12, "lodged", 0], 0.05],
    [[17, null, 0.3], 0.05],
    [[18, "great", -0.4], 0.1],
    [[18, "great", 0.6], 0.6],
    [[18, "wind:", 0], 0.6],
    [[18, "after", 0], 0.2],
    [[19, "fire", -0.4], 0.1],
    [[19, "fire:", 0.5], 0],
    [[24, null, 0.3], 0],
    [[25], 0.12],
    [[25, null, 0.3], 0.12],
    [[26], 0],
    [[28, null, 0.6], 0],
    [[29], 0.25],
    [[29, "found", 0], 0],
  ],
  // Within the cave.
  hall: [
    [[12, "lodged", -0.3], 0],
    [[12, "lodged", 0.6], 0.25],
    [[12, null, 0.3], 0.25],
    [[13], 0.1],
    [[17, null, 0.3], 0.1],
    [[18], 0.2],
    [[19, "fire:", 0], 0.2],
    [[19, "fire:", 0.8], 0],
    [[20, "went", 0], 0],
    [[20, "went", 1], 0.08],
    [[24, null, 0.3], 0.08],
    [[25], 0],
  ],
  // The fire on the mountain, and the fire of the feast.
  fire: [
    [[19, "fire", -0.5], 0],
    [[19, "fire", 0.3], 0.45],
    [[19, "fire:", 0], 0.45],
    [[19, "fire:", 0.9], 0],
    [[34, "slew", -0.3], 0],
    [[34, "slew", 0.6], 0.3],
    [[34, "Then", -0.3], 0.3],
    [[34, "Then", 0.6], 0],
  ],
  // The ploughed field.
  green: [
    [[29, "found", -0.3], 0],
    [[29, "found", 0.6], 0.3],
    [[33, null, 0.3], 0.3],
    [[34], 0.1],
    [[34, "slew", 0], 0],
    [[34, "Then", -0.3], 0],
    [[34, "Then", 0.6], 0.3],
    [[34, null, 10], 0.25],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["lyre-dark", [0, "slain", -0.3], 0.25, 0],
  ["haste", [1, "sent", -0.2], 0.25, -0.2],
  ["knock", [2], 0.3, 0],
  ["haste", [3, "arose", -0.2], 0.25, 0],
  ["steps", [4], 0.25, 0],
  ["lyre-dark", [5], 0.3, 0],
  ["stars", [6], 0.3, 0],
  ["light", [6, "angel", -0.3], 0.35, 0],
  ["rise", [8, "did", -0.3], 0.25, 0],
  ["light", [9, "touched", -0.3], 0.35, 0],
  ["rise", [11], 0.3, 0],
  ["steps", [11, "went", -0.2], 0.25, 0],
  ["lyre-day", [11, "Horeb", -0.3], 0.3, 0],
  ["light", [12, "word", -0.3], 0.35, 0],
  ["lyre-dark", [15, "even", -0.3], 0.3, 0],
  ["gust", [18, "great", -0.4], 0.5, 0],
  ["thunder-far", [18, "brake", -0.2], 0.4, 0.3],
  ["thunder", [18, "earthquake;", -0.3], 0.55, 0],
  ["thunder-far", [19, "earthquake", -0.2], 0.3, -0.3],
  ["breath", [19, "still", -0.2], 0.25, 0],
  ["steps", [20, "went", -0.2], 0.2, 0],
  ["light", [20, "voice", -0.3], 0.3, 0],
  ["lyre-dark", [23, "even", -0.3], 0.25, 0],
  ["lyre-day", [28], 0.3, 0],
  ["steps", [29], 0.25, 0],
  ["herd", [29, "plowing", -0.2], 0.3, 0],
  ["lyre-day", [29, "cast", -0.3], 0.35, 0],
  ["haste", [30, "ran", -0.2], 0.25, 0],
  ["crowd", [34, "gave", -0.2], 0.2, 0],
  ["steps", [34, "went", -0.2], 0.25, 0],
  ["lyre-end", [34, null, 0.8], 0.9, 0],
];

export const FIRST_KINGS_19: Story = {
  folder: "1-kings-19",
  cover: "26-entering",
  lines,
  tones: TONES,
  god: TONES.holy,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
