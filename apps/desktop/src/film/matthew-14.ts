// Matthew 14 in pictures and sounds, on the words of the King James Version: the death of John
// the Baptist, the five thousand fed, and the walking on the sea. John's death is not drawn: no
// sword, no head, no dish and no dancing. It is told by places: the prison's shut door, the
// king's house lit at night, the hall left empty and a covered bier carried far off. The king is
// a crowned back. Jesus is never shown by his face: a man in a cloak, seen from behind or far off.

import { type At, BURN, type Scene, type Single, type Story, SWAY, SWELL, WIND } from "./film";
import lines from "./matthew-14.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is his cloak and nothing
// else: there is none in the king's house, and it is first seen far off on the shore.
const GOLD = oklch(0.8, 0.16, 78);

const TONES = {
  // The king's house by day.
  court: { paper: oklch(0.9, 0.035, 82), ink: oklch(0.2, 0.06, 268), ember: GOLD, dusk: 0.2 },
  // The fortress and the prison under it.
  rock: { paper: oklch(0.78, 0.03, 278), ink: oklch(0.14, 0.05, 272), ember: GOLD, dusk: 0.45 },
  // The feast by lamp light.
  feast: { paper: oklch(0.9, 0.085, 72), ink: oklch(0.15, 0.05, 276), ember: GOLD, dusk: 0.32 },
  // What the feast leaves.
  dark: { paper: oklch(0.6, 0.035, 272), ink: oklch(0.1, 0.04, 274), ember: GOLD, dusk: 0.62 },
  grey: { paper: oklch(0.84, 0.02, 252), ink: oklch(0.17, 0.045, 268), ember: GOLD, dusk: 0.35 },
  shore: { paper: oklch(0.94, 0.04, 95), ink: oklch(0.26, 0.075, 262), ember: GOLD, dusk: 0 },
  grass: { paper: oklch(0.95, 0.055, 102), ink: oklch(0.27, 0.07, 258), ember: GOLD, dusk: 0 },
  evening: { paper: oklch(0.9, 0.075, 62), ink: oklch(0.22, 0.075, 268), ember: GOLD, dusk: 0.25 },
  dusk: { paper: oklch(0.85, 0.07, 45), ink: oklch(0.2, 0.07, 270), ember: GOLD, dusk: 0.4 },
  night: { paper: oklch(0.78, 0.045, 255), ink: oklch(0.14, 0.055, 268), ember: GOLD, dusk: 0.5 },
  storm: { paper: oklch(0.72, 0.04, 258), ink: oklch(0.12, 0.05, 270), ember: GOLD, dusk: 0.55 },
  // First light on the still water.
  calm: { paper: oklch(0.9, 0.05, 72), ink: oklch(0.2, 0.065, 266), ember: GOLD, dusk: 0.18 },
} satisfies Record<string, Tone>;

// Spray off the wave tops, and motes of light in the air: [kind, how many, how fast, how large].
const SPRAY: Scene["bits"] = [5, 0.06, 2.8, 0.2];
const MOTES: Scene["bits"] = [1, 0.04, 0.3, 0.14];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Herod hears of the fame of Jesus.
  {
    art: "01-heard",
    at: 0,
    tone: "court",
    cam: [
      [0, 0.49, 0.62, 1.3],
      [1, 0.52, 0.42, 2],
    ],
  },
  {
    art: "02-servants",
    at: [1],
    tone: "court",
    cam: [
      [0, 0.5, 0.55, 1.15],
      [1, 0.5, 0.6, 1.9],
    ],
  },
  {
    art: "01-heard",
    at: [2, "and", -0.3],
    tone: "court",
    cam: [
      [0, 0.64, 0.4, 2.3],
      [1, 0.66, 0.38, 2.8],
    ],
  },
  // John in prison.
  {
    art: "03-fortress",
    at: [3],
    tone: "rock",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.64, 0.34, 1.6],
    ],
  },
  {
    art: "04-door",
    at: [3, "put", -0.3],
    tone: "rock",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.49, 0.44, 1.6],
    ],
    spots: [[BURN, 0.77, 0.36, 0.08, 0.1, 0.03, 1.3]],
  },
  // It is not lawful for thee to have her.
  {
    art: "05-lawful",
    at: [4],
    tone: "court",
    cam: [
      [0, 0.5, 0.5, 1.12],
      [1, 0.5, 0.52, 1.32],
    ],
  },
  {
    art: "06-feared",
    at: [6],
    tone: "court",
    cam: [
      [0, 0.25, 0.6, 1.5],
      [1, 0.62, 0.55, 1.5],
    ],
  },
  // The birthday: lights and shapes at table, and no dancer.
  {
    art: "07-feast",
    at: [7],
    tone: "feast",
    cam: [
      [0, 0.5, 0.6, 1.2],
      [1, 0.5, 0.6, 1.45],
    ],
    spots: [
      [BURN, 0.29, 0.39, 0.08, 0.14, 0.03, 1.3],
      [BURN, 0.71, 0.39, 0.08, 0.14, 0.03, 1.3],
    ],
  },
  {
    art: "08-oath",
    at: [8],
    tone: "feast",
    cam: [
      [0, 0.5, 0.57, 1.15],
      [1, 0.5, 0.6, 2],
    ],
  },
  {
    art: "09-mother",
    at: [9],
    tone: "feast",
    cam: [
      [0, 0.5, 0.5, 1.2],
      [1, 0.5, 0.52, 1.5],
    ],
  },
  // What she asks for is not drawn: the prison door.
  {
    art: "04-door",
    at: [10],
    tone: "rock",
    cam: [
      [0, 0.49, 0.44, 1.6],
      [1, 0.48, 0.36, 2.3],
    ],
    spots: [[BURN, 0.77, 0.36, 0.08, 0.1, 0.03, 1.3]],
  },
  {
    art: "10-sorry",
    at: [10, null, 0.5],
    tone: "feast",
    cam: [
      [0, 0.5, 0.5, 1.2],
      [1, 0.5, 0.52, 1.6],
    ],
  },
  {
    art: "08-oath",
    at: [11, "nevertheless", -0.3],
    tone: "feast",
    cam: [
      [0, 0.3, 0.64, 2.2],
      [1, 0.7, 0.64, 2.2],
    ],
  },
  {
    art: "10-sorry",
    at: [11, "commanded", -0.6],
    tone: "feast",
    cam: [
      [0, 0.5, 0.53, 1.6],
      [1, 0.5, 0.53, 1.9],
    ],
  },
  // John's death: the fortress, the shut door, the lit house, the empty hall.
  {
    art: "03-fortress",
    at: [11, null, 0.9],
    tone: "dark",
    cam: [
      [0, 0.66, 0.3, 1.9],
      [1, 0.66, 0.28, 1.7],
    ],
  },
  {
    art: "04-door",
    at: [12, "and", -0.2],
    tone: "dark",
    cam: [
      [0, 0.49, 0.42, 2],
      [1, 0.5, 0.46, 1.5],
    ],
    spots: [[BURN, 0.77, 0.36, 0.08, 0.1, 0.03, 1.3]],
  },
  {
    art: "07-feast",
    at: [13],
    tone: "dark",
    cam: [
      [0, 0.5, 0.25, 2],
      [1, 0.5, 0.22, 2.3],
    ],
    spots: [
      [BURN, 0.29, 0.39, 0.08, 0.14, 0.03, 1.3],
      [BURN, 0.71, 0.39, 0.08, 0.14, 0.03, 1.3],
    ],
  },
  {
    art: "11-empty",
    at: [13, "she", -0.3],
    tone: "dark",
    cam: [
      [0, 0.5, 0.45, 1.15],
      [1, 0.56, 0.55, 1.6],
    ],
  },
  // His disciples bury him and tell Jesus.
  {
    art: "12-bier",
    at: [14],
    tone: "grey",
    cam: [
      [0, 0.55, 0.5, 1.2],
      [1, 0.62, 0.52, 1.7],
    ],
  },
  {
    art: "13-told",
    at: [14, "went", -0.3],
    tone: "shore",
    cam: [
      [0, 0.45, 0.5, 1.2],
      [1, 0.495, 0.52, 2],
    ],
  },
  // Into a desert place apart.
  {
    art: "14-ship",
    at: [15, "departed", -0.2],
    tone: "shore",
    cam: [
      [0, 0.53, 0.4, 2],
      [1, 0.5, 0.45, 1.35],
    ],
    spots: [[SWAY, 0.5, 0.55, 0.9, 0.2, 0.006, 0.8]],
  },
  {
    art: "15-followed",
    at: [15, "and", -0.2],
    tone: "shore",
    cam: [
      [0, 0.385, 0.6, 1.3],
      [1, 0.6, 0.62, 1.3],
    ],
  },
  // The multitude.
  {
    art: "16-multitude",
    at: [16],
    tone: "grass",
    cam: [
      [0, 0.45, 0.5, 1.15],
      [1, 0.5, 0.505, 1.5],
    ],
  },
  {
    art: "17-sick",
    at: [16, "moved", -0.3],
    tone: "grass",
    cam: [
      [0, 0.46, 0.6, 1.1],
      [1, 0.47, 0.61, 1.18],
    ],
  },
  // Evening: send the multitude away.
  {
    art: "18-evening",
    at: [17],
    tone: "evening",
    cam: [
      [0, 0.5, 0.42, 1.15],
      [1, 0.6, 0.38, 1.6],
    ],
  },
  {
    art: "18-evening",
    at: [18],
    tone: "evening",
    cam: [
      [0, 0.6, 0.38, 1.6],
      [1, 0.66, 0.38, 2.1],
    ],
  },
  {
    art: "16-multitude",
    at: [18, "send", -0.3],
    tone: "evening",
    cam: [
      [0, 0.8, 0.33, 2.2],
      [1, 0.78, 0.33, 2.4],
    ],
  },
  {
    art: "18-evening",
    at: [18, "that", -0.3],
    tone: "evening",
    cam: [
      [0, 0.74, 0.385, 2.2],
      [1, 0.8, 0.39, 2.6],
    ],
  },
  // Give ye them to eat.
  {
    art: "19-give",
    at: [19],
    tone: "evening",
    cam: [
      [0, 0.5, 0.58, 1.12],
      [1, 0.52, 0.585, 1.18],
    ],
  },
  {
    art: "19-give",
    at: [20],
    tone: "evening",
    cam: [
      [0, 0.64, 0.42, 2],
      [1, 0.68, 0.42, 2.3],
    ],
  },
  // Five loaves and two fishes.
  {
    art: "20-loaves",
    at: [21],
    tone: "evening",
    cam: [
      [0, 0.5, 0.45, 1.15],
      [1, 0.53, 0.42, 1.35],
    ],
  },
  {
    art: "19-give",
    at: [23],
    tone: "evening",
    cam: [
      [0, 0.54, 0.585, 1.2],
      [1, 0.5, 0.58, 1.12],
    ],
  },
  // The five thousand.
  {
    art: "21-grass",
    at: [25],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.56, 0.42, 1.6],
    ],
  },
  {
    art: "20-loaves",
    at: [25, "took", -0.3],
    tone: "evening",
    cam: [
      [0, 0.42, 0.36, 1.7],
      [1, 0.68, 0.46, 1.7],
    ],
  },
  {
    art: "22-blessed",
    at: [25, "looking", -0.3],
    tone: "evening",
    cam: [
      [0, 0.52, 0.47, 1.1],
      [1, 0.5, 0.47, 1.1],
    ],
    rays: [0.5, 0.05, 0.04, 0],
  },
  {
    art: "23-gave",
    at: [25, "gave", -0.3],
    tone: "evening",
    cam: [
      [0, 0.92, 0.3, 2.2],
      [1, 0.6, 0.5, 1.7],
    ],
  },
  {
    art: "23-gave",
    at: [26],
    tone: "evening",
    cam: [
      [0, 0.6, 0.5, 1.7],
      [1, 0.42, 0.42, 2],
    ],
  },
  // Twelve baskets full.
  {
    art: "24-baskets",
    at: [26, "took", -0.4],
    tone: "dusk",
    cam: [
      [0, 0.13, 0.5, 1.7],
      [1, 0.87, 0.5, 1.7],
    ],
  },
  {
    art: "21-grass",
    at: [27],
    tone: "dusk",
    cam: [
      [0, 0.56, 0.42, 1.7],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  // The disciples sent ahead; he goes up to pray.
  {
    art: "25-sentaway",
    at: [28],
    tone: "dusk",
    cam: [
      [0, 0.45, 0.57, 1.25],
      [1, 0.13, 0.42, 2.1],
    ],
  },
  {
    art: "25-sentaway",
    at: [28, "while", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.64, 0.56, 1.7],
      [1, 0.7, 0.57, 1.9],
    ],
  },
  {
    art: "26-mountain",
    at: [29, "went", -0.2],
    tone: "night",
    cam: [
      [0, 0.5, 0.45, 1.15],
      [1, 0.5, 0.47, 1.9],
    ],
  },
  // The ship tossed with waves.
  {
    art: "27-tossed",
    at: [30],
    tone: "storm",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.55, 0.42, 1.5],
    ],
    bits: SPRAY,
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  // Walking on the sea.
  {
    art: "28-walking",
    at: [31],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.55, 0.5, 1.6],
    ],
    spots: [
      [SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1],
      [WIND, 0.55, 0.45, 0.2, 0.25, 0.015, 1.4],
    ],
  },
  {
    art: "29-spirit",
    at: [32],
    tone: "storm",
    cam: [
      [0, 0.5, 0.45, 1.15],
      [1, 0.6, 0.42, 1.5],
    ],
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  {
    art: "29-spirit",
    at: [33],
    tone: "storm",
    cam: [
      [0, 0.65, 0.33, 2.6],
      [1, 0.66, 0.31, 3],
    ],
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  {
    art: "27-tossed",
    at: [34],
    tone: "storm",
    cam: [
      [0, 0.45, 0.42, 1.9],
      [1, 0.5, 0.42, 2.1],
    ],
    bits: SPRAY,
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  // Be of good cheer; it is I.
  {
    art: "30-cheer",
    at: [35],
    tone: "night",
    cam: [
      [0, 0.42, 0.5, 1.12],
      [1, 0.42, 0.5, 1.25],
    ],
    spots: [
      [SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1],
      [WIND, 0.25, 0.45, 0.25, 0.3, 0.015, 1.4],
    ],
  },
  {
    art: "30-cheer",
    at: [36],
    tone: "night",
    cam: [
      [0, 0.42, 0.51, 1.3],
      [1, 0.4, 0.51, 1.4],
    ],
    spots: [
      [SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1],
      [WIND, 0.25, 0.45, 0.25, 0.3, 0.015, 1.4],
    ],
  },
  // Peter.
  {
    art: "31-peter",
    at: [37],
    tone: "storm",
    cam: [
      [0, 0.7, 0.57, 1.45],
      [1, 0.76, 0.58, 1.7],
    ],
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  {
    art: "30-cheer",
    at: [39],
    tone: "night",
    cam: [
      [0, 0.36, 0.35, 2],
      [1, 0.38, 0.35, 2.3],
    ],
    spots: [
      [SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1],
      [WIND, 0.25, 0.45, 0.25, 0.3, 0.015, 1.4],
    ],
  },
  {
    art: "31-peter",
    at: [41],
    tone: "storm",
    cam: [
      [0, 0.76, 0.58, 1.7],
      [1, 0.77, 0.585, 1.9],
    ],
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  {
    art: "32-walked",
    at: [41, "he", -0.2],
    tone: "night",
    cam: [
      [0, 0.5, 0.52, 1.2],
      [1, 0.55, 0.535, 1.5],
    ],
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  {
    art: "27-tossed",
    at: [42],
    tone: "storm",
    cam: [
      [0, 0.7, 0.3, 1.6],
      [1, 0.8, 0.28, 2],
    ],
    bits: SPRAY,
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.008, 1]],
  },
  {
    art: "33-sinking",
    at: [42, "beginning", -0.3],
    tone: "storm",
    cam: [
      [0, 0.5, 0.42, 1.2],
      [1, 0.55, 0.38, 1.6],
    ],
    bits: SPRAY,
    spots: [[SWELL, 0.5, 0.72, 1, 0.4, 0.02, 1.1]],
  },
  // The hand that catches him.
  {
    art: "34-hand",
    at: [44],
    tone: "night",
    cam: [
      [0, 0.55, 0.4, 1.15],
      [1, 0.45, 0.4, 1.6],
    ],
    spots: [[SWELL, 0.4, 0.78, 0.8, 0.4, 0.02, 1.1]],
  },
  {
    art: "34-hand",
    at: [45],
    tone: "night",
    cam: [
      [0, 0.45, 0.4, 1.6],
      [1, 0.5, 0.42, 1.3],
    ],
    spots: [[SWELL, 0.4, 0.78, 0.8, 0.4, 0.02, 1.1]],
  },
  // The wind ceased.
  {
    art: "35-calm",
    at: [46],
    tone: "calm",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.5, 0.42, 1.25],
    ],
    spots: [[SWAY, 0.5, 0.8, 1, 0.3, 0.004, 0.6]],
  },
  {
    art: "35-calm",
    at: [47],
    tone: "calm",
    cam: [
      [0, 0.48, 0.42, 1.5],
      [1, 0.54, 0.38, 1.9],
    ],
    spots: [[SWAY, 0.5, 0.8, 1, 0.3, 0.004, 0.6]],
  },
  {
    art: "35-calm",
    at: [48],
    tone: "calm",
    cam: [
      [0, 0.56, 0.36, 2.2],
      [1, 0.57, 0.35, 2.5],
    ],
    spots: [[SWAY, 0.5, 0.8, 1, 0.3, 0.004, 0.6]],
  },
  // The land of Gennesaret.
  {
    art: "36-gennesaret",
    at: [49],
    tone: "shore",
    cam: [
      [0, 0.45, 0.45, 1.15],
      [1, 0.55, 0.4, 1.5],
    ],
  },
  {
    art: "36-gennesaret",
    at: [50],
    tone: "shore",
    cam: [
      [0, 0.66, 0.44, 2.3],
      [1, 0.7, 0.445, 2.6],
    ],
  },
  {
    art: "37-brought",
    at: [50, "they", -0.2],
    tone: "grass",
    cam: [
      [0, 0.38, 0.58, 1.6],
      [1, 0.64, 0.35, 2],
    ],
  },
  // The hem of his garment.
  {
    art: "38-hem",
    at: [51],
    tone: "grass",
    cam: [
      [0, 0.5, 0.42, 1.15],
      [1, 0.5, 0.38, 1.5],
    ],
  },
  {
    art: "38-hem",
    at: [51, "and", -0.2],
    tone: "grass",
    cam: [
      [0, 0.3, 0.34, 2],
      [1, 0.7, 0.34, 2],
    ],
    bits: MOTES,
  },
  {
    art: "39-whole",
    at: [51, "perfectly", -0.3],
    tone: "grass",
    cam: [
      [0, 0.5, 0.62, 2.4],
      [1, 0.57, 0.44, 1.9],
    ],
    bits: MOTES,
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 5.6,
  3: 1.5,
  4: 1.1,
  6: 1.3,
  7: 1.8,
  9: 1.1,
  10: 0.7,
  11: 1.6,
  12: 2,
  13: 1.6,
  14: 2.2,
  15: 2.2,
  16: 1.4,
  17: 1.8,
  19: 1.1,
  21: 1,
  25: 1.6,
  26: 1.2,
  27: 1.2,
  28: 2,
  29: 1.2,
  30: 2,
  31: 1.8,
  32: 1.2,
  34: 0.9,
  35: 1.3,
  37: 1.2,
  39: 1,
  41: 1.1,
  42: 1.3,
  44: 0.6,
  46: 1.8,
  47: 1.4,
  49: 2.2,
  50: 1.2,
  51: 1.4,
};

const AFTER = 12;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The king's house, by day and at the feast.
  hall: [
    [0, 0.3],
    [[2, null, 0.3], 0.3],
    [[3], 0],
    [[6, null, 0.3], 0],
    [[7], 0.32],
    [[9, null, 0.3], 0.32],
    [[10], 0],
    [[10, null, 0.3], 0],
    [[11], 0.22],
    [[11, null, 0.3], 0.22],
    [[12], 0],
  ],
  // The fortress, the prison, and what is done there unseen.
  unease: [
    [[2, null, 0.3], 0],
    [[3], 0.22],
    [[3, null, 0.3], 0.22],
    [[4], 0],
    [[9, null, 0.3], 0],
    [[10], 0.25],
    [[10, null, 0.3], 0.25],
    [[11], 0],
    [[11, null, 0.3], 0],
    [[12], 0.28],
    [[13, null, 0.3], 0.28],
    [[14], 0],
  ],
  night: [
    [[11, null, 0.3], 0],
    [[12], 0.25],
    [[14, null, 0.3], 0.25],
    [[15], 0],
    [[28, null, 0.3], 0],
    [[29], 0.3],
    [[29, null, 0.3], 0.3],
    [[30], 0],
  ],
  // The lake: the shore, then the storm, then still water.
  sea: [
    [[14, "went", -0.6], 0],
    [[14, "went", 0.3], 0.25],
    [[15, null, 0.3], 0.25],
    [[16], 0],
    [[27, null, 0.3], 0],
    [[28], 0.25],
    [[29, "went", -0.4], 0.25],
    [[29, "went", 0.6], 0],
    [[29, null, 0.3], 0],
    [[30], 0.5],
    [[45, null, 0.3], 0.5],
    [[46, "wind", 0], 0.18],
    [[49, null, 0.3], 0.18],
    [[50], 0],
  ],
  // The grass: the multitude by day, and the plain of Gennesaret.
  green: [
    [[15, null, 0.3], 0],
    [[16], 0.28],
    [[16, null, 0.3], 0.28],
    [[17], 0],
    [[49, null, 0.3], 0],
    [[50], 0.28],
    [[51, null, 1.5], 0.28],
    [[51, null, 4], 0.38],
    [[51, null, 11], 0.38],
  ],
  // Evening on the slope.
  dusk: [
    [[16, null, 0.3], 0],
    [[17], 0.26],
    [[27, null, 0.3], 0.26],
    [[28], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["crowd", [2, "and", -0.3], 0.18, 0.2],
  ["lyre-dark", [3], 0.3, 0],
  ["shut", [3, "put", 0.2], 0.4, 0],
  ["steps", [4], 0.25, -0.1],
  ["crowd", [6, "feared", 0], 0.28, 0],
  ["pipe", [7], 0.35, 0.1],
  ["crowd", [7, "danced", 0], 0.22, -0.2],
  ["pluck", [8, "promised", 0], 0.3, 0],
  ["lyre-dark", [10], 0.35, 0],
  ["lyre-dark", [11, "commanded", -0.6], 0.3, 0],
  ["steps", [12], 0.3, 0],
  ["shut", [12, "prison", 0.3], 0.5, 0],
  ["lyre-dark", [13, "she", -0.3], 0.3, 0],
  ["steps", [14, "took", 0], 0.22, 0],
  ["splash", [15, "departed", 0], 0.25, 0.2],
  ["creak", [15, "ship", 0], 0.25, 0.1],
  ["steps", [15, "followed", -0.2], 0.3, -0.2],
  ["crowd", [16], 0.3, 0],
  ["light", [16, "healed", -0.3], 0.3, 0],
  ["crowd", [18, "send", -0.3], 0.22, 0],
  ["lyre-day", [20], 0.35, 0],
  ["crowd", [25], 0.28, 0],
  ["light", [25, "blessed", -0.3], 0.35, 0],
  ["lyre-day", [26], 0.35, 0],
  ["crowd", [27], 0.25, 0],
  ["creak", [28, "ship", -0.3], 0.3, -0.2],
  ["splash", [28, "go", 0], 0.25, -0.2],
  ["steps", [28, "while", -0.3], 0.22, 0.2],
  ["stars", [29, "alone", -0.5], 0.3, 0],
  ["gust", [30], 0.5, 0],
  ["creak", [30, "tossed", -0.2], 0.35, 0.1],
  ["splash", [30, "waves", 0], 0.35, -0.2],
  ["gust", [30, "wind", -0.3], 0.4, 0.2],
  ["light", [31, "walking", -0.4], 0.3, 0],
  ["gust", [32, "troubled", -0.3], 0.35, 0],
  ["creak", [34], 0.35, 0],
  ["lyre-day", [36], 0.35, 0],
  ["creak", [41], 0.3, -0.1],
  ["light", [41, "walked", -0.2], 0.3, 0],
  ["gust", [42, "wind", -0.4], 0.55, 0],
  ["splash", [42, "sink", -0.2], 0.45, 0],
  ["splash", [44, "caught", -0.2], 0.3, 0],
  ["light", [44, "caught", 0], 0.35, 0],
  ["stars", [46, "ceased", 0], 0.35, 0],
  ["lyre-day", [46, null, 0.6], 0.35, 0],
  ["choir", [48], 0.3, 0],
  ["splash", [49, "came", 0], 0.2, 0],
  ["steps", [50, "sent", -0.2], 0.25, 0.2],
  ["crowd", [50, "brought", -0.2], 0.25, 0],
  ["light", [51, "touched", -0.3], 0.35, 0],
  ["choir", [51, "were", -0.3], 0.3, 0],
  ["lyre-end", [51, null, 0.8], 0.9, 0],
];

export const MATTHEW_14: Story = {
  folder: "matthew-14",
  cover: "30-cheer",
  lines,
  tones: TONES,
  god: TONES.shore,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
