// 1 Samuel 17 in pictures and sounds, on the words of the King James Version: the two armies and
// the valley between them, the giant who comes out morning and evening, the shepherd boy sent with
// bread, the king's armour put on and put off, five smooth stones, and the sling. Nothing cruel is
// shown: the giant falls far off, and the sword held up against the sky stands for what it did.

import lines from "./1-samuel-17.json";
import type { At, Scene, Single, Story } from "./film";
import { oklch, type Tone } from "./press";

// The ink is the brown of the dry hills. The second colour is brass: the giant's helmet, his coat
// of mail and his greaves, and the king's armour put on the boy.
const BRASS = oklch(0.74, 0.14, 78);

const TONES = {
  valley: { paper: oklch(0.93, 0.05, 88), ink: oklch(0.24, 0.045, 55), ember: BRASS, dusk: 0 },
  camp: { paper: oklch(0.89, 0.045, 80), ink: oklch(0.21, 0.045, 45), ember: BRASS, dusk: 0.12 },
  // Beth-lehem: the green of the pasture.
  home: { paper: oklch(0.94, 0.055, 98), ink: oklch(0.27, 0.05, 135), ember: BRASS, dusk: 0 },
  dawn: { paper: oklch(0.9, 0.06, 62), ink: oklch(0.21, 0.045, 30), ember: BRASS, dusk: 0.22 },
  tent: { paper: oklch(0.87, 0.065, 70), ink: oklch(0.2, 0.045, 35), ember: BRASS, dusk: 0.2 },
  // What the boy tells of: the lion and the bear, by night.
  night: { paper: oklch(0.76, 0.045, 262), ink: oklch(0.15, 0.04, 268), ember: BRASS, dusk: 0.5 },
  light: { paper: oklch(0.975, 0.06, 92), ink: oklch(0.23, 0.045, 55), ember: BRASS, dusk: 0 },
  fight: { paper: oklch(0.95, 0.045, 84), ink: oklch(0.18, 0.04, 40), ember: BRASS, dusk: 0 },
  evening: { paper: oklch(0.86, 0.07, 60), ink: oklch(0.2, 0.045, 25), ember: BRASS, dusk: 0.3 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // The two armies, and the valley between them.
  {
    art: "01-armies",
    at: 0,
    tone: "valley",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.28, 0.45, 1.5],
    ],
  },
  {
    art: "02-valley",
    at: [1],
    tone: "valley",
    cam: [
      [0, 0.2, 0.45, 1.6],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "02-valley",
    at: [2],
    tone: "valley",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [0.45, 0.8, 0.45, 1.6],
      [1, 0.5, 0.68, 1.4],
    ],
  },
  // The champion.
  {
    art: "03-champion",
    at: [3],
    tone: "valley",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.76, 0.42, 2],
    ],
  },
  {
    art: "04-helmet",
    at: [4],
    tone: "valley",
    cam: [
      [0, 0.78, 0.28, 1.5],
      [0.45, 0.78, 0.3, 1.5],
      [1, 0.5, 0.62, 1.15],
    ],
  },
  {
    art: "05-greaves",
    at: [5],
    tone: "valley",
    cam: [
      [0, 0.55, 0.3, 1.4],
      [1, 0.5, 0.6, 1.1],
    ],
  },
  {
    art: "06-spear",
    at: [6],
    tone: "valley",
    cam: [
      [0, 0.42, 0.3, 1.6],
      [0.6, 0.42, 0.5, 1.3],
      [1, 0.55, 0.65, 1.4],
    ],
  },
  {
    art: "07-cried",
    at: [7],
    tone: "valley",
    cam: [
      [0, 0.62, 0.5, 1],
      [1, 0.7, 0.35, 1.3],
    ],
  },
  {
    art: "07-cried",
    at: [8],
    tone: "valley",
    cam: [
      [0, 0.7, 0.35, 1.3],
      [1, 0.85, 0.3, 1.6],
    ],
  },
  {
    art: "06-spear",
    at: [9],
    tone: "valley",
    cam: [
      [0, 0.3, 0.35, 1.5],
      [1, 0.3, 0.3, 1.9],
    ],
  },
  {
    art: "08-dismayed",
    at: [9, "but", -0.3],
    tone: "camp",
    cam: [
      [0, 0.63, 0.37, 1.9],
      [1, 0.55, 0.45, 1.3],
    ],
  },
  {
    art: "04-helmet",
    at: [10],
    tone: "valley",
    cam: [
      [0, 0.45, 0.5, 1.1],
      [1, 0.3, 0.42, 1.7],
    ],
  },
  {
    art: "08-dismayed",
    at: [12],
    tone: "camp",
    cam: [
      [0, 0.5, 0.55, 1.1],
      [1, 0.35, 0.7, 1.5],
    ],
  },
  // Beth-lehem: Jesse and his youngest son.
  {
    art: "09-jesse",
    at: [13],
    tone: "home",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.2, 0.6, 1.5],
    ],
  },
  {
    art: "09-jesse",
    at: [14],
    tone: "home",
    cam: [
      [0, 0.2, 0.6, 1.5],
      [1, 0.72, 0.58, 1.7],
    ],
  },
  {
    art: "10-sheep",
    at: [15],
    tone: "home",
    cam: [
      [0, 0.42, 0.4, 1.5],
      [1, 0.42, 0.45, 1.2],
    ],
  },
  {
    art: "10-sheep",
    at: [16],
    tone: "home",
    cam: [
      [0, 0.42, 0.45, 1.2],
      [1, 0.6, 0.5, 1.3],
    ],
  },
  {
    art: "11-fortydays",
    at: [17],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.64, 0.38, 1.7],
    ],
  },
  {
    art: "12-loaves",
    at: [18],
    tone: "home",
    cam: [
      [0, 0.35, 0.45, 1.3],
      [1, 0.42, 0.55, 1.3],
    ],
  },
  {
    art: "12-loaves",
    at: [20],
    tone: "home",
    cam: [
      [0, 0.2, 0.8, 1.7],
      [1, 0.3, 0.7, 1.4],
    ],
  },
  {
    art: "12-loaves",
    at: [21],
    tone: "home",
    cam: [
      [0, 0.6, 0.55, 1.3],
      [1, 0.82, 0.55, 1.6],
    ],
  },
  // To the camp.
  {
    art: "13-early",
    at: [22],
    tone: "dawn",
    cam: [
      [0, 0.7, 0.3, 1.4],
      [1, 0.4, 0.55, 1.2],
    ],
  },
  {
    art: "14-trench",
    at: [22, "came", -0.3],
    tone: "camp",
    cam: [
      [0, 0.3, 0.6, 1.4],
      [1, 0.62, 0.42, 1.4],
    ],
  },
  {
    art: "02-valley",
    at: [23],
    tone: "valley",
    cam: [
      [0, 0.5, 0.45, 1.5],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "14-trench",
    at: [24],
    tone: "camp",
    cam: [
      [0, 0.62, 0.42, 1.4],
      [1, 0.25, 0.6, 1.5],
    ],
  },
  {
    art: "15-brethren",
    at: [24, "ran", -0.2],
    tone: "camp",
    cam: [
      [0, 0.52, 0.7, 1.5],
      [0.55, 0.56, 0.4, 1.5],
      [1, 0.57, 0.36, 1.9],
    ],
  },
  {
    art: "16-cameup",
    at: [25, "behold", -0.3],
    tone: "camp",
    cam: [
      [0, 0.5, 0.6, 1.1],
      [0.6, 0.6, 0.38, 1.9],
      [1, 0.57, 0.65, 1.6],
    ],
  },
  {
    art: "17-fled",
    at: [26],
    tone: "camp",
    cam: [
      [0, 0.5, 0.4, 1.3],
      [1, 0.35, 0.75, 1.4],
    ],
  },
  {
    art: "18-men",
    at: [27],
    tone: "camp",
    cam: [
      [0, 0.6, 0.6, 1.2],
      [1, 0.35, 0.5, 1.5],
    ],
  },
  {
    art: "18-men",
    at: [28, "king", -0.5],
    tone: "camp",
    cam: [
      [0, 0.6, 0.45, 1.4],
      [1, 0.85, 0.22, 1.9],
    ],
  },
  {
    art: "19-david",
    at: [29],
    tone: "camp",
    cam: [
      [0, 0.5, 0.6, 1.2],
      [1, 0.55, 0.6, 1.5],
    ],
  },
  {
    art: "16-cameup",
    at: [30, "for", -0.3],
    tone: "camp",
    cam: [
      [0, 0.58, 0.55, 1.4],
      [1, 0.6, 0.4, 1.9],
    ],
  },
  {
    art: "18-men",
    at: [31],
    tone: "camp",
    cam: [
      [0, 0.5, 0.6, 1.3],
      [1, 0.6, 0.6, 1.1],
    ],
  },
  // His eldest brother.
  {
    art: "20-eliab",
    at: [33],
    tone: "camp",
    cam: [
      [0, 0.72, 0.62, 1.4],
      [1, 0.45, 0.35, 1.3],
    ],
  },
  {
    art: "20-eliab",
    at: [34],
    tone: "camp",
    cam: [
      [0, 0.45, 0.35, 1.3],
      [1, 0.62, 0.3, 1.6],
    ],
  },
  {
    art: "10-sheep",
    at: [34, "whom", -0.4],
    tone: "home",
    cam: [
      [0, 0.75, 0.72, 1.6],
      [1, 0.6, 0.68, 1.3],
    ],
  },
  {
    art: "20-eliab",
    at: [34, "know", -0.4],
    tone: "camp",
    cam: [
      [0, 0.5, 0.35, 1.5],
      [1, 0.7, 0.55, 1.3],
    ],
  },
  {
    art: "21-turned",
    at: [35],
    tone: "camp",
    cam: [
      [0, 0.62, 0.6, 1.6],
      [1, 0.62, 0.6, 1.4],
    ],
  },
  {
    art: "21-turned",
    at: [37],
    tone: "camp",
    cam: [
      [0, 0.62, 0.6, 1.4],
      [1, 0.45, 0.55, 1.05],
    ],
  },
  // Before the king.
  {
    art: "22-saul",
    at: [38],
    tone: "tent",
    cam: [
      [0, 0.68, 0.55, 1.9],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "22-saul",
    at: [39],
    tone: "tent",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.4, 0.4, 1.5],
    ],
  },
  {
    art: "23-youth",
    at: [41],
    tone: "tent",
    cam: [
      [0, 0.52, 0.6, 1.2],
      [1, 0.6, 0.5, 1.8],
    ],
  },
  {
    art: "23-youth",
    at: [43],
    tone: "tent",
    cam: [
      [0, 0.6, 0.5, 1.8],
      [1, 0.62, 0.5, 2],
    ],
  },
  {
    art: "10-sheep",
    at: [44],
    tone: "home",
    cam: [
      [0, 0.4, 0.42, 1.3],
      [1, 0.45, 0.45, 1.2],
    ],
  },
  {
    art: "24-lion",
    at: [44, "there", -0.3],
    tone: "night",
    cam: [
      [0, 0.25, 0.55, 1.3],
      [1, 0.75, 0.45, 1.5],
    ],
  },
  {
    art: "24-lion",
    at: [45],
    tone: "night",
    cam: [
      [0, 0.75, 0.45, 1.5],
      [1, 0.4, 0.5, 1.3],
    ],
  },
  {
    art: "25-bear",
    at: [45, "when", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.35, 1.5],
    ],
  },
  {
    art: "25-bear",
    at: [46],
    tone: "night",
    cam: [
      [0, 0.6, 0.35, 1.5],
      [1, 0.2, 0.72, 1.8],
    ],
  },
  {
    art: "22-saul",
    at: [46, "this", -0.3],
    tone: "tent",
    cam: [
      [0, 0.38, 0.4, 1.5],
      [1, 0.38, 0.35, 1.8],
    ],
  },
  {
    art: "26-deliver",
    at: [47],
    tone: "light",
    cam: [
      [0, 0.46, 0.55, 1.2],
      [1, 0.52, 0.3, 1.6],
    ],
  },
  {
    art: "27-go",
    at: [49],
    tone: "tent",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.4, 1.5],
    ],
  },
  // The king's armour.
  {
    art: "28-armed",
    at: [51],
    tone: "tent",
    cam: [
      [0, 0.52, 0.5, 1],
      [1, 0.52, 0.3, 1.6],
    ],
  },
  {
    art: "29-cannot",
    at: [52],
    tone: "tent",
    cam: [
      [0, 0.5, 0.6, 1.5],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "29-cannot",
    at: [53],
    tone: "tent",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.35, 1.5],
    ],
  },
  {
    art: "30-putoff",
    at: [54],
    tone: "tent",
    cam: [
      [0, 0.55, 0.75, 1.5],
      [1, 0.55, 0.7, 1.3],
    ],
  },
  {
    art: "30-putoff",
    at: [55],
    tone: "tent",
    cam: [
      [0, 0.55, 0.7, 1.3],
      [1, 0.55, 0.45, 1.8],
    ],
  },
  // Five smooth stones.
  {
    art: "31-stones",
    at: [55, "chose", -0.3],
    tone: "valley",
    cam: [
      [0, 0.3, 0.6, 1.5],
      [0.5, 0.6, 0.6, 1.4],
      [1, 0.8, 0.6, 1.4],
    ],
  },
  {
    art: "32-drewnear",
    at: [55, "drew", -0.4],
    tone: "fight",
    cam: [
      [0, 0.48, 0.8, 1.6],
      [1, 0.55, 0.55, 1.1],
    ],
  },
  // In the valley.
  {
    art: "33-cameon",
    at: [56],
    tone: "fight",
    cam: [
      [0, 0.3, 0.6, 1.2],
      [1, 0.55, 0.6, 1.5],
    ],
  },
  {
    art: "34-disdained",
    at: [57],
    tone: "fight",
    cam: [
      [0, 0.62, 0.55, 1.5],
      [1, 0.72, 0.55, 2],
    ],
  },
  {
    art: "34-disdained",
    at: [58],
    tone: "fight",
    cam: [
      [0, 0.72, 0.55, 2],
      [1, 0.66, 0.5, 1.7],
    ],
  },
  {
    art: "35-fowls",
    at: [61],
    tone: "fight",
    cam: [
      [0, 0.5, 0.7, 1.4],
      [0.6, 0.4, 0.25, 1.4],
      [1, 0.8, 0.8, 1.6],
    ],
  },
  {
    art: "36-name",
    at: [63],
    tone: "fight",
    cam: [
      [0, 0.62, 0.3, 1.5],
      [1, 0.62, 0.35, 1.3],
    ],
  },
  {
    art: "36-name",
    at: [64, "but", -0.3],
    tone: "light",
    cam: [
      [0, 0.45, 0.6, 1.5],
      [1, 0.42, 0.6, 1.8],
    ],
  },
  {
    art: "36-name",
    at: [65],
    tone: "fight",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  {
    art: "35-fowls",
    at: [65, "carcases", -0.4],
    tone: "fight",
    cam: [
      [0, 0.4, 0.3, 1.3],
      [1, 0.6, 0.35, 1.5],
    ],
  },
  {
    art: "37-earth",
    at: [65, "that", -0.3],
    tone: "light",
    cam: [
      [0, 0.5, 0.6, 1.3],
      [1, 0.5, 0.35, 1.2],
    ],
  },
  {
    art: "37-earth",
    at: [66],
    tone: "fight",
    cam: [
      [0, 0.5, 0.6, 1.5],
      [1, 0.5, 0.68, 1.9],
    ],
  },
  {
    art: "38-battle",
    at: [66, "for", -0.3],
    tone: "light",
    cam: [
      [0, 0.35, 0.5, 1.2],
      [1, 0.65, 0.25, 1.5],
    ],
  },
  // The sling.
  {
    art: "39-ran",
    at: [67],
    tone: "fight",
    cam: [
      [0, 0.75, 0.4, 1.5],
      [0.5, 0.72, 0.42, 1.4],
      [1, 0.35, 0.55, 1.35],
    ],
  },
  {
    art: "40-sling",
    at: [68],
    tone: "fight",
    cam: [
      [0, 0.5, 0.75, 1.5],
      [0.55, 0.6, 0.45, 1.2],
      [1, 0.25, 0.2, 1.7],
    ],
  },
  {
    art: "41-fell",
    at: [68, "fell", -0.9],
    tone: "fight",
    cam: [
      [0, 0.6, 0.6, 1.9],
      [1, 0.6, 0.62, 1.4],
    ],
  },
  {
    art: "42-prevailed",
    at: [69],
    tone: "fight",
    cam: [
      [0, 0.2, 0.38, 1.3],
      [1, 0.45, 0.52, 1.05],
    ],
  },
  {
    art: "43-sword",
    at: [70],
    tone: "light",
    cam: [
      [0, 0.55, 0.6, 1.3],
      [1, 0.4, 0.25, 1.4],
    ],
  },
  // They fled.
  {
    art: "44-theyfled",
    at: [70, "when", -0.4],
    tone: "valley",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.6, 0.4, 1.5],
    ],
  },
  {
    art: "45-pursued",
    at: [71],
    tone: "valley",
    cam: [
      [0, 0.4, 0.65, 1.3],
      [1, 0.75, 0.25, 1.7],
    ],
  },
  {
    art: "44-theyfled",
    at: [71, "wounded", -0.5],
    tone: "valley",
    cam: [
      [0, 0.3, 0.7, 1.5],
      [1, 0.2, 0.3, 1.5],
    ],
  },
  {
    art: "46-tents",
    at: [72],
    tone: "camp",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.5, 1.4],
    ],
  },
  {
    art: "47-armour",
    at: [73],
    tone: "tent",
    cam: [
      [0, 0.7, 0.6, 1.5],
      [1, 0.35, 0.55, 1.2],
    ],
  },
  // Whose son is this youth?
  {
    art: "48-whose",
    at: [74],
    tone: "valley",
    cam: [
      [0, 0.52, 0.8, 1.9],
      [1, 0.5, 0.55, 1.05],
    ],
  },
  {
    art: "48-whose",
    at: [75],
    tone: "valley",
    cam: [
      [0, 0.5, 0.55, 1.05],
      [1, 0.2, 0.4, 1.5],
    ],
  },
  {
    art: "48-whose",
    at: [76],
    tone: "valley",
    cam: [
      [0, 0.8, 0.4, 1.5],
      [1, 0.82, 0.4, 1.6],
    ],
  },
  {
    art: "48-whose",
    at: [78],
    tone: "valley",
    cam: [
      [0, 0.2, 0.4, 1.5],
      [1, 0.4, 0.6, 1.3],
    ],
  },
  {
    art: "49-before",
    at: [80],
    tone: "evening",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.35, 0.55, 1.4],
    ],
  },
  {
    art: "49-before",
    at: [81],
    tone: "evening",
    cam: [
      [0, 0.6, 0.4, 1.5],
      [1, 0.58, 0.38, 1.7],
    ],
  },
  {
    art: "49-before",
    at: [83],
    tone: "evening",
    cam: [
      [0, 0.33, 0.5, 1.6],
      [1, 0.33, 0.45, 1.8],
    ],
  },
  {
    art: "09-jesse",
    at: [84, "Jesse", -0.3],
    tone: "home",
    cam: [
      [0, 0.2, 0.6, 1.5],
      [1, 0.45, 0.5, 1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  3: 2,
  7: 1.4,
  8: 1,
  12: 2,
  13: 2.6,
  17: 1.8,
  18: 1.6,
  22: 2.2,
  24: 1.2,
  25: 1.2,
  26: 1.4,
  27: 1,
  29: 1.2,
  33: 1.6,
  35: 1,
  38: 2.2,
  41: 1,
  43: 1,
  47: 1.2,
  49: 1.4,
  51: 1.8,
  54: 1,
  55: 1.8,
  56: 2,
  58: 1,
  61: 1,
  63: 1.8,
  65: 1,
  66: 1.2,
  67: 2.2,
  68: 1.4,
  69: 2.4,
  70: 1.8,
  71: 1.6,
  72: 1.6,
  73: 1.6,
  74: 2.6,
  80: 2,
  83: 1.2,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  dry: [
    [0, 0.6],
    [5, 0.6],
    [[0], 0.35],
    [[12, null, 0.3], 0.3],
    [[13], 0.1],
    [[17], 0.3],
    [[18], 0.1],
    [[22, "came", 0], 0.3],
    [[37, null, 0.3], 0.3],
    [[38], 0.1],
    [[55, "chose", 0], 0.3],
    [[66, null, 0.3], 0.3],
    [[67], 0.15],
    [[69], 0.35],
    [[73], 0.15],
    [[74], 0.3],
    [[80], 0.15],
    [[84, null, 10], 0.15],
  ],
  unease: [
    [[3], 0],
    [[3, "champion", 0], 0.3],
    [[11, null, 0.3], 0.4],
    [[12, null, 0.3], 0.3],
    [[13], 0],
    [[17], 0],
    [[17, "drew", 0], 0.3],
    [[17, null, 0.3], 0.3],
    [[18], 0],
    [[25, "behold", -0.3], 0],
    [[25, "champion", 0], 0.35],
    [[26, null, 0.3], 0.35],
    [[29], 0.1],
    [[33], 0.2],
    [[37], 0],
    [[56], 0],
    [[56, "came", 0], 0.35],
    [[62, null, 0.3], 0.4],
    [[64, "but", 0], 0.1],
    [[65], 0.2],
    [[65, "that", 0], 0],
  ],
  green: [
    [[12, null, 0.6], 0],
    [[13], 0.4],
    [[16, null, 0.3], 0.4],
    [[17], 0],
    [[17, null, 0.6], 0],
    [[18], 0.35],
    [[22, "came", -0.3], 0.3],
    [[22, "came", 0.6], 0],
    [[34, "whom", -0.4], 0],
    [[34, "whom", 0.3], 0.3],
    [[34, "know", -0.4], 0.3],
    [[34, "know", 0.3], 0],
    [[84, "Jesse", -0.3], 0],
    [[84, null, 1], 0.35],
    [[84, null, 10], 0.35],
  ],
  fold: [
    [[14, null, 0.3], 0],
    [[15], 0.3],
    [[16, null, 0.3], 0.3],
    [[17], 0],
    [[43, null, 0.3], 0],
    [[44], 0.3],
    [[44, "there", 0], 0.1],
    [[45], 0],
  ],
  hall: [
    [[37, null, 0.6], 0],
    [[38], 0.3],
    [[43, null, 0.3], 0.3],
    [[44], 0.05],
    [[46, "this", 0], 0.3],
    [[55], 0.3],
    [[55, "chose", 0], 0],
    [[72, null, 0.6], 0],
    [[73], 0.25],
    [[73, null, 0.3], 0.25],
    [[74], 0],
  ],
  night: [
    [[44, "there", -0.3], 0],
    [[44, "there", 0.5], 0.4],
    [[46, "this", -0.3], 0.4],
    [[46, "this", 0.4], 0],
  ],
  river: [
    [[55, "chose", -0.3], 0],
    [[55, "chose", 0.4], 0.35],
    [[55, "drew", -0.4], 0.35],
    [[55, "drew", 0.4], 0],
  ],
  deep: [
    [[66, null, 0.6], 0],
    [[67], 0.35],
    [[68, "fell", -0.6], 0.5],
    [[68, "fell", 0.6], 0],
  ],
  dusk: [
    [[79, null, 0.6], 0],
    [[80], 0.35],
    [[84, "Jesse", -0.3], 0.35],
    [[84, null, 1], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["crowd", 2.6, 0.3, -0.3],
  ["horn", [0, "armies", -0.3], 0.3, 0.3],
  ["horn", [1, "pitched", -0.3], 0.3, -0.3],
  ["crowd", [2, "valley", -0.3], 0.2, 0],
  ["steps", [3, "champion", -0.3], 0.3, 0.3],
  ["lyre-dark", [3, "Goliath", -0.3], 0.3, 0],
  ["sword", [4, "helmet", -0.2], 0.25, 0.2],
  ["knock", [5, "greaves", -0.1], 0.3, 0],
  ["steps", [6, "one", -0.2], 0.25, 0.2],
  ["gust", [8], 0.3, 0],
  ["lyre-dark", [11], 0.3, 0],
  ["crowd", [12, "dismayed", -0.3], 0.3, 0],
  ["lyre-day", [13], 0.35, 0],
  ["steps", [14, "followed", -0.2], 0.25, 0.3],
  ["herd", [15], 0.3, -0.2],
  ["pipe", [16], 0.3, 0],
  ["horn", [17, "presented", -0.3], 0.25, 0.3],
  ["creak", [19, "run", -0.2], 0.25, 0.3],
  ["stars", [22], 0.25, 0],
  ["steps", [22, "went", -0.2], 0.3, 0],
  ["horn", [22, "host", -0.2], 0.3, 0.2],
  ["crowd", [22, "shouted", -0.4], 0.4, 0],
  ["haste", [24, "ran", -0.2], 0.35, 0],
  ["horn", [25, "behold", -0.2], 0.3, 0.3],
  ["haste", [26, "fled", -0.3], 0.35, -0.2],
  ["crowd", [26, "sore", -0.2], 0.3, 0],
  ["crowd", [28], 0.2, 0.2],
  ["light", [30, "living", -0.3], 0.3, 0],
  ["gust", [33, "anger", -0.2], 0.3, 0],
  ["herd", [34, "sheep", -0.2], 0.25, -0.2],
  ["steps", [38, "sent", -0.2], 0.25, 0],
  ["herd", [44, "sheep", -0.2], 0.25, -0.2],
  ["thunder-far", [44, "lion", -0.2], 0.3, 0.3],
  ["haste", [45, "went", -0.2], 0.3, 0],
  ["thunder-far", [45, "arose", -0.2], 0.35, 0.2],
  ["light", [48, "LORD", -0.3], 0.35, 0],
  ["light", [50, "LORD", -0.2], 0.3, 0],
  ["sword", [51, "helmet", -0.2], 0.3, 0],
  ["knock", [51, "coat", -0.2], 0.3, 0],
  ["sword", [52, "sword", -0.1], 0.3, 0],
  ["steps", [52, "assayed", 0], 0.3, 0],
  ["knock", [54, "off", 0], 0.35, 0],
  ["splash", [55, "stones", -0.3], 0.3, -0.2],
  ["steps", [55, "drew", -0.3], 0.3, 0],
  ["steps", [56], 0.35, 0.3],
  ["lyre-dark", [57, "disdained", -0.3], 0.3, 0],
  ["gust", [60, "cursed", -0.2], 0.3, 0],
  ["wings", [62, "fowls", -0.3], 0.35, 0],
  ["caw", [62, "air", 0], 0.3, 0.3],
  ["light", [64, "name", -0.3], 0.4, 0],
  ["choir", [64, "LORD", 0], 0.3, 0],
  ["wings", [65, "fowls", -0.2], 0.25, -0.2],
  ["light", [65, "that", -0.2], 0.35, 0],
  ["rise", [66, "for", -0.3], 0.35, 0],
  ["steps", [67, "arose", -0.2], 0.35, 0.3],
  ["haste", [67, "hasted", -0.3], 0.4, -0.2],
  ["gust", [68, "slang", -0.7], 0.4, 0],
  ["pluck", [68, "slang", 0], 0.4, 0],
  ["knock", [68, "smote", 0.1], 0.3, 0.3],
  ["thunder", [68, "fell", 0.2], 0.5, 0.2],
  ["lyre-day", [69, "prevailed", -0.3], 0.35, 0],
  ["sword", [70, "sword", -0.1], 0.35, 0],
  ["crowd", [70, "when", 0], 0.3, 0.3],
  ["haste", [70, "fled", -0.2], 0.3, 0.3],
  ["horn", [71], 0.4, -0.3],
  ["crowd", [71, "shouted", -0.3], 0.45, 0],
  ["haste", [71, "pursued", -0.2], 0.35, 0],
  ["gate", [71, "gates", -0.2], 0.3, 0.3],
  ["crowd", [72, "spoiled", -0.3], 0.25, 0],
  ["knock", [73, "armour", -0.2], 0.3, 0],
  ["gust", [74], 0.25, 0],
  ["steps", [80, "brought", -0.3], 0.3, 0],
  ["lyre-day", [84, "Jesse", -0.3], 0.35, 0],
  ["lyre-end", [84, null, 0.8], 0.9, 0],
];

export const FIRST_SAMUEL_17: Story = {
  folder: "1-samuel-17",
  cover: "36-name",
  lines,
  tones: TONES,
  god: TONES.light,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
