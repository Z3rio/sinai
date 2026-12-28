// John 11 in pictures and sounds, on the words of the King James Version: Lazarus of Bethany.
// Lazarus is never drawn sick or dead: his sickness is a house, a door and a lamp, and his grave a
// stone laid against a cave. He is seen alive and on his feet: small in the cave's mouth, and going
// home between his sisters. Jesus is never shown by his face: a man in a cloak, seen from behind or
// far off. All the others, the mourners and the council alike, are covered shapes seen from behind.

import { type At, BURN, type Scene, type Single, type Story, SWAY } from "./film";
import lines from "./john-11.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is his cloak and nothing else.
const GOLD = oklch(0.8, 0.16, 78);

const TONES = {
  // Bethany at evening, and the house by lamp light.
  eve: { paper: oklch(0.84, 0.06, 55), ink: oklch(0.18, 0.065, 270), ember: GOLD, dusk: 0.38 },
  lamp: { paper: oklch(0.87, 0.085, 72), ink: oklch(0.14, 0.05, 276), ember: GOLD, dusk: 0.38 },
  grey: { paper: oklch(0.85, 0.02, 250), ink: oklch(0.18, 0.045, 268), ember: GOLD, dusk: 0.3 },
  river: { paper: oklch(0.95, 0.045, 100), ink: oklch(0.27, 0.07, 256), ember: GOLD, dusk: 0 },
  noon: { paper: oklch(0.97, 0.055, 95), ink: oklch(0.29, 0.07, 260), ember: GOLD, dusk: 0 },
  dark: { paper: oklch(0.62, 0.04, 270), ink: oklch(0.11, 0.05, 272), ember: GOLD, dusk: 0.52 },
  road: { paper: oklch(0.93, 0.05, 85), ink: oklch(0.25, 0.07, 264), ember: GOLD, dusk: 0.08 },
  // The house of mourning by day.
  house: { paper: oklch(0.83, 0.04, 82), ink: oklch(0.16, 0.05, 272), ember: GOLD, dusk: 0.35 },
  // The first light: "I am the resurrection, and the life".
  dawn: { paper: oklch(0.94, 0.075, 82), ink: oklch(0.25, 0.08, 268), ember: GOLD, dusk: 0.05 },
  weep: { paper: oklch(0.88, 0.028, 262), ink: oklch(0.2, 0.055, 268), ember: GOLD, dusk: 0.22 },
  // Before the grave.
  rock: { paper: oklch(0.9, 0.028, 88), ink: oklch(0.21, 0.055, 266), ember: GOLD, dusk: 0.18 },
  // He that was dead came forth.
  light: { paper: oklch(0.97, 0.05, 92), ink: oklch(0.27, 0.075, 262), ember: GOLD, dusk: 0 },
  home: { paper: oklch(0.92, 0.075, 66), ink: oklch(0.23, 0.075, 268), ember: GOLD, dusk: 0.12 },
  dusk: { paper: oklch(0.8, 0.055, 40), ink: oklch(0.17, 0.065, 272), ember: GOLD, dusk: 0.45 },
  // The council by night.
  hall: { paper: oklch(0.82, 0.06, 74), ink: oklch(0.13, 0.05, 274), ember: GOLD, dusk: 0.42 },
  spring: { paper: oklch(0.95, 0.05, 98), ink: oklch(0.27, 0.07, 260), ember: GOLD, dusk: 0 },
  night: { paper: oklch(0.76, 0.045, 258), ink: oklch(0.13, 0.055, 268), ember: GOLD, dusk: 0.5 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Bethany: the house with the lamp.
  {
    art: "01-bethany",
    at: 0,
    tone: "eve",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.53, 0.5, 1.35],
    ],
  },
  {
    art: "02-house",
    at: [0, "named", -0.3],
    tone: "lamp",
    cam: [
      [0, 0.55, 0.47, 1.1],
      [1, 0.72, 0.45, 1.45],
    ],
    spots: [[BURN, 0.79, 0.42, 0.05, 0.09, 0.03, 1.3]],
  },
  // It was that Mary.
  {
    art: "04-ointment",
    at: [1],
    tone: "house",
    cam: [
      [0, 0.5, 0.4, 1.08],
      [1, 0.55, 0.42, 1.4],
    ],
  },
  {
    art: "02-house",
    at: [1, "whose", -0.3],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.5, 1.25],
      [1, 0.51, 0.5, 1.5],
    ],
    spots: [[BURN, 0.79, 0.42, 0.05, 0.09, 0.03, 1.3]],
  },
  // His sisters sent unto him.
  {
    art: "05-messenger",
    at: [2],
    tone: "grey",
    cam: [
      [0, 0.42, 0.58, 1.12],
      [1, 0.54, 0.57, 1.4],
    ],
  },
  {
    art: "03-sisters",
    at: [3],
    tone: "lamp",
    cam: [
      [0, 0.47, 0.55, 1.1],
      [1, 0.47, 0.555, 1.28],
    ],
  },
  // Beyond Jordan.
  {
    art: "06-jordan",
    at: [4],
    tone: "river",
    cam: [
      [0, 0.6, 0.5, 1.02],
      [1, 0.5, 0.5, 1.25],
    ],
  },
  {
    art: "06-jordan",
    at: [5],
    tone: "river",
    cam: [
      [0, 0.47, 0.51, 1.3],
      [1, 0.47, 0.52, 1.5],
    ],
  },
  // He abode two days still.
  {
    art: "07-abode",
    at: [6],
    tone: "eve",
    cam: [
      [0, 0.3, 0.57, 1.1],
      [1, 0.24, 0.57, 1.25],
    ],
    spots: [[BURN, 0.675, 0.54, 0.04, 0.08, 0.03, 1.3]],
  },
  {
    art: "07-abode",
    at: [7],
    tone: "eve",
    cam: [
      [0, 0.66, 0.58, 1.4],
      [1, 0.64, 0.6, 1.55],
    ],
    spots: [[BURN, 0.675, 0.54, 0.04, 0.08, 0.03, 1.3]],
  },
  // Into Judaea again.
  {
    art: "08-judaea",
    at: [8],
    tone: "river",
    cam: [
      [0, 0.5, 0.5, 1.06],
      [1, 0.5, 0.54, 1.35],
    ],
  },
  {
    art: "08-judaea",
    at: [10],
    tone: "river",
    cam: [
      [0, 0.22, 0.53, 1.25],
      [1, 0.25, 0.54, 1.35],
    ],
  },
  // The stoning is stones by a road, and nobody there.
  {
    art: "09-stones",
    at: [11, "Jews", -0.4],
    tone: "road",
    cam: [
      [0, 0.6, 0.45, 1.1],
      [1, 0.42, 0.47, 1.45],
    ],
  },
  // Twelve hours in the day.
  {
    art: "10-twelve",
    at: [12],
    tone: "noon",
    cam: [
      [0, 0.5, 0.56, 1.2],
      [1, 0.5, 0.57, 1.35],
    ],
  },
  {
    art: "10-twelve",
    at: [13, "because", -0.3],
    tone: "noon",
    cam: [
      [0, 0.53, 0.28, 1.7],
      [1, 0.56, 0.2, 1.9],
    ],
  },
  {
    art: "11-nightpath",
    at: [14],
    tone: "dark",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.55, 1.4],
    ],
  },
  {
    art: "13-plainly",
    at: [15],
    tone: "weep",
    cam: [
      [0, 0.5, 0.6, 1.06],
      [1, 0.5, 0.614, 1.12],
    ],
  },
  // Our friend Lazarus sleepeth.
  {
    art: "01-bethany",
    at: [16],
    tone: "night",
    cam: [
      [0, 0.53, 0.5, 1.5],
      [1, 0.53, 0.51, 1.9],
    ],
  },
  {
    art: "13-plainly",
    at: [17],
    tone: "weep",
    cam: [
      [0, 0.783, 0.44, 2.3],
      [1, 0.785, 0.45, 2.45],
    ],
  },
  // He spake of his death: the lamp gone out.
  {
    art: "12-lampout",
    at: [19],
    tone: "grey",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.47, 0.42, 1.5],
    ],
  },
  {
    art: "13-plainly",
    at: [20],
    tone: "weep",
    cam: [
      [0, 0.5, 0.614, 1.12],
      [1, 0.5, 0.6, 1.06],
    ],
  },
  {
    art: "08-judaea",
    at: [22, "nevertheless", -0.3],
    tone: "river",
    cam: [
      [0, 0.5, 0.53, 1.2],
      [1, 0.56, 0.53, 1.35],
    ],
  },
  // Thomas.
  {
    art: "14-thomas",
    at: [23],
    tone: "road",
    cam: [
      [0, 0.5, 0.5, 1.06],
      [1, 0.52, 0.52, 1.15],
    ],
  },
  {
    art: "14-thomas",
    at: [24],
    tone: "road",
    cam: [
      [0, 0.52, 0.52, 1.15],
      [1, 0.6, 0.5, 1.3],
    ],
  },
  // Up from the Jordan.
  {
    art: "15-road",
    at: [25],
    tone: "road",
    cam: [
      [0, 0.4, 0.45, 1.1],
      [1, 0.6, 0.4, 1.4],
    ],
  },
  // Four days: the shut stone.
  {
    art: "16-tomb",
    at: [25, "lain", -0.5],
    tone: "grey",
    cam: [
      [0, 0.5, 0.48, 1.1],
      [1, 0.51, 0.48, 1.4],
    ],
  },
  {
    art: "17-furlongs",
    at: [26],
    tone: "road",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.55, 0.42, 1.5],
    ],
  },
  {
    art: "18-comfort",
    at: [27],
    tone: "weep",
    cam: [
      [0, 0.45, 0.63, 1.25],
      [1, 0.47, 0.66, 1.42],
    ],
  },
  // Martha goes to meet him; Mary sits in the house.
  {
    art: "20-martha",
    at: [28],
    tone: "road",
    cam: [
      [0, 0.5, 0.53, 1.15],
      [1, 0.56, 0.53, 1.35],
    ],
  },
  {
    art: "19-sat",
    at: [28, "but", -0.3],
    tone: "house",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.48, 0.52, 1.4],
    ],
    spots: [[BURN, 0.625, 0.585, 0.015, 0.04, 0.03, 1.3]],
  },
  {
    art: "21-met",
    at: [29],
    tone: "road",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.49, 0.52, 1.35],
    ],
  },
  {
    art: "21-met",
    at: [31],
    tone: "road",
    cam: [
      [0, 0.52, 0.5, 1.4],
      [1, 0.5, 0.53, 1.65],
    ],
  },
  {
    art: "21-met",
    at: [32],
    tone: "road",
    cam: [
      [0, 0.47, 0.52, 1.5],
      [1, 0.55, 0.5, 1.25],
    ],
  },
  // The resurrection at the last day: shut graves, and the sun coming.
  {
    art: "22-lastday",
    at: [34],
    tone: "grey",
    cam: [
      [0, 0.45, 0.45, 1.1],
      [1, 0.38, 0.42, 1.45],
    ],
  },
  // I am the resurrection, and the life.
  {
    art: "23-iam",
    at: [36],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.48, 1.08],
      [1, 0.5, 0.5, 1.5],
    ],
  },
  {
    art: "23-iam",
    at: [37, "he", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1.5],
      [1, 0.5, 0.52, 1.8],
    ],
  },
  {
    art: "22-lastday",
    at: [38],
    tone: "dawn",
    cam: [
      [0, 0.38, 0.42, 1.45],
      [1, 0.5, 0.42, 1.1],
    ],
  },
  {
    art: "21-met",
    at: [38, "Believest", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.52, 1.35],
      [1, 0.5, 0.53, 1.5],
    ],
  },
  {
    art: "21-met",
    at: [40],
    tone: "dawn",
    cam: [
      [0, 0.55, 0.52, 1.5],
      [1, 0.53, 0.52, 1.3],
    ],
  },
  // The Master is come, and calleth for thee.
  {
    art: "24-secretly",
    at: [41],
    tone: "house",
    cam: [
      [0, 0.4, 0.5, 1.15],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "24-secretly",
    at: [42],
    tone: "house",
    cam: [
      [0, 0.5, 0.5, 1.12],
      [1, 0.52, 0.505, 1.24],
    ],
  },
  {
    art: "25-arose",
    at: [43],
    tone: "house",
    cam: [
      [0, 0.5, 0.47, 1.05],
      [1, 0.51, 0.45, 1.35],
    ],
  },
  {
    art: "26-place",
    at: [44],
    tone: "road",
    cam: [
      [0, 0.5, 0.47, 1.08],
      [1, 0.35, 0.47, 1.3],
    ],
  },
  // They follow her.
  {
    art: "19-sat",
    at: [45],
    tone: "house",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.62, 0.52, 1.4],
    ],
    spots: [[BURN, 0.625, 0.585, 0.015, 0.04, 0.03, 1.3]],
  },
  {
    art: "25-arose",
    at: [45, "saw", -0.3],
    tone: "house",
    cam: [
      [0, 0.5, 0.46, 1.3],
      [1, 0.52, 0.45, 1.6],
    ],
  },
  {
    art: "27-followed",
    at: [45, "followed", -0.3],
    tone: "weep",
    cam: [
      [0, 0.42, 0.57, 1.15],
      [1, 0.62, 0.52, 1.4],
    ],
  },
  // She fell down at his feet.
  {
    art: "26-place",
    at: [47],
    tone: "weep",
    cam: [
      [0, 0.3, 0.47, 1.2],
      [1, 0.27, 0.47, 1.4],
    ],
  },
  {
    art: "28-feet",
    at: [47, "she", -0.3],
    tone: "weep",
    cam: [
      [0, 0.45, 0.55, 1.1],
      [1, 0.45, 0.56, 1.25],
    ],
  },
  {
    art: "28-feet",
    at: [48],
    tone: "weep",
    cam: [
      [0, 0.45, 0.56, 1.25],
      [1, 0.42, 0.56, 1.35],
    ],
  },
  {
    art: "29-weeping",
    at: [49],
    tone: "weep",
    cam: [
      [0, 0.5, 0.53, 1.1],
      [1, 0.52, 0.53, 1.35],
    ],
  },
  {
    art: "29-weeping",
    at: [49, "groaned", -0.5],
    tone: "weep",
    cam: [
      [0, 0.54, 0.54, 1.5],
      [1, 0.52, 0.55, 1.75],
    ],
  },
  // Where have ye laid him?
  {
    art: "30-where",
    at: [50],
    tone: "weep",
    cam: [
      [0, 0.42, 0.6, 1.2],
      [1, 0.38, 0.63, 1.35],
    ],
  },
  {
    art: "30-where",
    at: [52],
    tone: "weep",
    cam: [
      [0, 0.38, 0.63, 1.35],
      [1, 0.48, 0.62, 1.25],
    ],
  },
  // Jesus wept.
  {
    art: "31-wept",
    at: [53, null, 0.6],
    tone: "weep",
    cam: [
      [0, 0.5, 0.59, 1.1],
      [1, 0.5, 0.59, 1.25],
    ],
  },
  {
    art: "32-loved",
    at: [55],
    tone: "weep",
    cam: [
      [0, 0.53, 0.5, 1.1],
      [1, 0.56, 0.48, 1.4],
    ],
  },
  // He opened the eyes of the blind: a staff and a bowl left lying.
  {
    art: "33-blind",
    at: [57],
    tone: "noon",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.53, 0.4, 1.5],
    ],
    spots: [[SWAY, 0.55, 0.72, 0.7, 0.16, 0.005, 0.7]],
  },
  {
    art: "16-tomb",
    at: [58, "caused", -0.4],
    tone: "grey",
    cam: [
      [0, 0.51, 0.48, 1.4],
      [1, 0.5, 0.48, 1.15],
    ],
  },
  // The grave: a cave, and a stone upon it.
  {
    art: "34-cave",
    at: [59],
    tone: "rock",
    cam: [
      [0, 0.57, 0.55, 1.08],
      [1, 0.58, 0.56, 1.22],
    ],
  },
  {
    art: "16-tomb",
    at: [59, "It", -0.2],
    tone: "rock",
    cam: [
      [0, 0.51, 0.48, 1.3],
      [1, 0.51, 0.48, 1.6],
    ],
  },
  {
    art: "34-cave",
    at: [60],
    tone: "rock",
    cam: [
      [0, 0.585, 0.56, 1.2],
      [1, 0.585, 0.56, 1.25],
    ],
  },
  // Martha's hand.
  {
    art: "35-hand",
    at: [62],
    tone: "rock",
    cam: [
      [0, 0.5, 0.47, 1.1],
      [1, 0.5, 0.49, 1.25],
    ],
  },
  {
    art: "35-hand",
    at: [63],
    tone: "rock",
    cam: [
      [0, 0.52, 0.49, 1.28],
      [1, 0.5, 0.48, 1.1],
    ],
  },
  {
    art: "34-cave",
    at: [64],
    tone: "rock",
    cam: [
      [0, 0.58, 0.56, 1.22],
      [1, 0.57, 0.55, 1.08],
    ],
  },
  // They took away the stone.
  {
    art: "36-away",
    at: [66],
    tone: "rock",
    cam: [
      [0, 0.45, 0.45, 1.1],
      [1, 0.5, 0.42, 1.35],
    ],
  },
  // Father, I thank thee.
  {
    art: "37-lifted",
    at: [66, "Jesus", -0.5],
    tone: "light",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.53, 1.35],
    ],
  },
  {
    art: "37-lifted",
    at: [67],
    tone: "light",
    cam: [
      [0, 0.5, 0.53, 1.35],
      [1, 0.5, 0.5, 1.06],
    ],
  },
  {
    art: "38-standby",
    at: [68, "people", -0.6],
    tone: "rock",
    cam: [
      [0, 0.5, 0.5, 1.1],
      [1, 0.5, 0.5, 1.35],
    ],
  },
  // Lazarus, come forth.
  {
    art: "39-cried",
    at: [69],
    tone: "rock",
    cam: [
      [0, 0.36, 0.52, 1.08],
      [1, 0.4, 0.53, 1.2],
    ],
  },
  {
    art: "39-cried",
    at: [70],
    tone: "rock",
    cam: [
      [0, 0.42, 0.53, 1.2],
      [1, 0.5, 0.54, 1.3],
    ],
  },
  // He came forth: far off, small and on his feet.
  {
    art: "40-forth",
    at: [70, null, 1],
    tone: "light",
    cam: [
      [0, 0.5, 0.46, 1.02],
      [1, 0.495, 0.42, 1.35],
    ],
  },
  {
    art: "40-forth",
    at: [71, "bound", -0.3],
    tone: "light",
    cam: [
      [0, 0.495, 0.42, 1.35],
      [1, 0.493, 0.41, 1.6],
    ],
  },
  {
    art: "40-forth",
    at: [71, "Jesus", -0.3],
    tone: "light",
    cam: [
      [0, 0.493, 0.41, 1.5],
      [1, 0.5, 0.45, 1.15],
    ],
  },
  // Loose him, and let him go.
  {
    art: "41-loose",
    at: [72],
    tone: "light",
    cam: [
      [0, 0.5, 0.47, 1.1],
      [1, 0.5, 0.45, 1.35],
    ],
  },
  {
    art: "42-bands",
    at: [72, null, 0.6],
    tone: "light",
    cam: [
      [0, 0.5, 0.6, 1.2],
      [1, 0.48, 0.62, 1.5],
    ],
  },
  {
    art: "43-walking",
    at: [72, null, 4],
    tone: "home",
    cam: [
      [0, 0.5, 0.54, 1.1],
      [1, 0.49, 0.55, 1.4],
    ],
  },
  {
    art: "44-believed",
    at: [73, "believed", -2.6],
    tone: "home",
    cam: [
      [0, 0.5, 0.53, 1.1],
      [1, 0.51, 0.56, 1.3],
    ],
  },
  // Some went their ways to the Pharisees.
  {
    art: "45-told",
    at: [74],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.42, 1.08],
      [1, 0.52, 0.4, 1.35],
    ],
  },
  // The council.
  {
    art: "46-council",
    at: [75],
    tone: "hall",
    cam: [
      [0, 0.5, 0.45, 1.05],
      [1, 0.5, 0.46, 1.3],
    ],
    spots: [
      [BURN, 0.5, 0.23, 0.04, 0.05, 0.02, 1.3],
      [BURN, 0.275, 0.18, 0.05, 0.05, 0.02, 1.3],
      [BURN, 0.74, 0.22, 0.05, 0.05, 0.02, 1.3],
    ],
  },
  {
    art: "46-council",
    at: [76],
    tone: "hall",
    cam: [
      [0, 0.42, 0.46, 1.5],
      [1, 0.5, 0.47, 1.6],
    ],
    spots: [
      [BURN, 0.5, 0.23, 0.04, 0.05, 0.02, 1.3],
      [BURN, 0.275, 0.18, 0.05, 0.05, 0.02, 1.3],
      [BURN, 0.74, 0.22, 0.05, 0.05, 0.02, 1.3],
    ],
  },
  {
    art: "46-council",
    at: [77],
    tone: "hall",
    cam: [
      [0, 0.5, 0.47, 1.6],
      [1, 0.5, 0.45, 1.2],
    ],
    spots: [
      [BURN, 0.5, 0.23, 0.04, 0.05, 0.02, 1.3],
      [BURN, 0.275, 0.18, 0.05, 0.05, 0.02, 1.3],
      [BURN, 0.74, 0.22, 0.05, 0.05, 0.02, 1.3],
    ],
  },
  {
    art: "47-city",
    at: [77, "Romans", -0.4],
    tone: "dusk",
    cam: [
      [0, 0.55, 0.47, 1.1],
      [1, 0.62, 0.45, 1.45],
    ],
  },
  // Caiaphas.
  {
    art: "48-caiaphas",
    at: [78],
    tone: "hall",
    cam: [
      [0, 0.5, 0.58, 1.1],
      [1, 0.5, 0.59, 1.15],
    ],
    spots: [
      [BURN, 0.327, 0.29, 0.02, 0.05, 0.03, 1.3],
      [BURN, 0.4, 0.335, 0.02, 0.04, 0.03, 1.3],
      [BURN, 0.613, 0.335, 0.02, 0.04, 0.03, 1.3],
      [BURN, 0.687, 0.29, 0.02, 0.05, 0.03, 1.3],
    ],
  },
  {
    art: "48-caiaphas",
    at: [80],
    tone: "hall",
    cam: [
      [0, 0.5, 0.415, 1.62],
      [1, 0.505, 0.42, 1.75],
    ],
    spots: [
      [BURN, 0.327, 0.29, 0.02, 0.05, 0.03, 1.3],
      [BURN, 0.4, 0.335, 0.02, 0.04, 0.03, 1.3],
      [BURN, 0.613, 0.335, 0.02, 0.04, 0.03, 1.3],
      [BURN, 0.687, 0.29, 0.02, 0.05, 0.03, 1.3],
    ],
  },
  {
    art: "48-caiaphas",
    at: [81],
    tone: "hall",
    cam: [
      [0, 0.505, 0.42, 1.75],
      [1, 0.5, 0.415, 1.62],
    ],
    spots: [
      [BURN, 0.327, 0.29, 0.02, 0.05, 0.03, 1.3],
      [BURN, 0.4, 0.335, 0.02, 0.04, 0.03, 1.3],
      [BURN, 0.613, 0.335, 0.02, 0.04, 0.03, 1.3],
      [BURN, 0.687, 0.29, 0.02, 0.05, 0.03, 1.3],
    ],
  },
  // That Jesus should die for that nation.
  {
    art: "49-nation",
    at: [81, "prophesied", -0.4],
    tone: "eve",
    cam: [
      [0, 0.25, 0.42, 1.4],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  // Together in one.
  {
    art: "50-gather",
    at: [82],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.45, 1.05],
      [1, 0.5, 0.48, 1.5],
    ],
  },
  // What they plan is not drawn: a shut door, and a light under it.
  {
    art: "51-counsel",
    at: [83],
    tone: "night",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.5, 0.45, 1.5],
    ],
  },
  // He walked no more openly.
  {
    art: "52-wilderness",
    at: [84],
    tone: "eve",
    cam: [
      [0, 0.5, 0.53, 1.1],
      [1, 0.6, 0.55, 1.35],
    ],
  },
  {
    art: "53-ephraim",
    at: [84, "city", -0.6],
    tone: "night",
    cam: [
      [0, 0.5, 0.47, 1.1],
      [1, 0.5, 0.5, 1.35],
    ],
  },
  // The passover.
  {
    art: "54-passover",
    at: [85],
    tone: "spring",
    cam: [
      [0, 0.45, 0.53, 1.08],
      [1, 0.5, 0.55, 1.2],
    ],
  },
  {
    art: "54-passover",
    at: [85, "many", -0.3],
    tone: "spring",
    cam: [
      [0, 0.52, 0.55, 1.2],
      [1, 0.68, 0.32, 1.6],
    ],
  },
  {
    art: "55-temple",
    at: [86],
    tone: "spring",
    cam: [
      [0, 0.5, 0.6, 1.15],
      [1, 0.5, 0.61, 1.3],
    ],
  },
  {
    art: "55-temple",
    at: [87],
    tone: "spring",
    cam: [
      [0, 0.35, 0.615, 1.35],
      [1, 0.62, 0.615, 1.35],
    ],
  },
  {
    art: "56-gate",
    at: [88],
    tone: "dusk",
    cam: [
      [0, 0.3, 0.61, 1.15],
      [1, 0.42, 0.62, 1.25],
    ],
  },
  {
    art: "56-gate",
    at: [88, "if", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.46, 0.61, 1.25],
      [1, 0.5, 0.61, 1.35],
    ],
  },
  // And he is far away, under the stars.
  {
    art: "53-ephraim",
    at: [88, null, 0.8],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.35],
      [1, 0.5, 0.45, 1.05],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 5.6,
  1: 1.1,
  2: 1.4,
  4: 2,
  6: 1.6,
  8: 2,
  10: 1.3,
  14: 1,
  15: 1.6,
  19: 1.6,
  20: 1.4,
  21: 0.7,
  22: 2,
  23: 1.4,
  25: 2.2,
  26: 1.5,
  28: 1.2,
  29: 1.8,
  32: 1.5,
  34: 1.2,
  36: 2,
  37: 0.6,
  39: 1.6,
  41: 2,
  43: 1.3,
  44: 1.3,
  45: 1.3,
  47: 1.5,
  49: 2,
  50: 0.8,
  54: 3.6,
  55: 4.2,
  57: 1.1,
  59: 2,
  60: 1.2,
  62: 1.2,
  64: 1.4,
  66: 2.2,
  67: 0.9,
  69: 1.8,
  70: 0.7,
  71: 5.4,
  72: 0.6,
  73: 8.2,
  74: 1.8,
  75: 2,
  78: 1.6,
  81: 1.6,
  82: 1.4,
  83: 1.8,
  84: 2.2,
  85: 2.4,
  86: 1.4,
  88: 1.6,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // Bethany at night, the dark path, and the last of the film.
  night: [
    [0, 0.32],
    [[0, null, 0.3], 0.32],
    [[1], 0],
    [[2, null, 0.3], 0],
    [[3], 0.28],
    [[3, null, 0.3], 0.28],
    [[4], 0],
    [[13, null, 0.3], 0],
    [[14], 0.32],
    [[14, null, 0.3], 0.32],
    [[15], 0],
    [[15, null, 0.3], 0],
    [[16], 0.22],
    [[16, null, 0.3], 0.22],
    [[17], 0],
    [[82, null, 0.3], 0],
    [[83], 0.28],
    [[83, null, 0.3], 0.28],
    [[84], 0],
    [[84, "city", -0.8], 0],
    [[84, "city", 0.4], 0.3],
    [[84, null, 0.6], 0.3],
    [[85], 0],
    [[88, null, 0.6], 0],
    [[88, null, 2.4], 0.36],
    [[88, null, 12], 0.36],
  ],
  // By the Jordan.
  river: [
    [[3, null, 0.3], 0],
    [[4], 0.28],
    [[9, null, 0.3], 0.28],
    [[10], 0],
    [[14, null, 0.3], 0],
    [[15], 0.22],
    [[15, null, 0.3], 0.22],
    [[16], 0],
    [[16, null, 0.3], 0],
    [[17], 0.22],
    [[18, null, 0.3], 0.22],
    [[19], 0],
    [[19, null, 0.3], 0],
    [[20], 0.24],
    [[22, null, 0.3], 0.24],
    [[23], 0],
  ],
  dry: [
    [[9, null, 0.3], 0],
    [[10], 0.24],
    [[13, null, 0.3], 0.24],
    [[14], 0],
    [[22, null, 0.3], 0],
    [[23], 0.28],
    [[26, null, 0.3], 0.28],
    [[27], 0],
    [[28, null, 0.3], 0],
    [[29], 0.24],
    [[33, null, 0.3], 0.24],
    [[34], 0],
    [[43, null, 0.3], 0],
    [[44], 0.24],
    [[44, null, 0.3], 0.24],
    [[45], 0],
  ],
  // The house of mourning.
  hall: [
    [[26, null, 0.3], 0],
    [[27], 0.2],
    [[28, null, 0.3], 0.2],
    [[29], 0],
    [[40, null, 0.3], 0],
    [[41], 0.22],
    [[43, null, 0.3], 0.22],
    [[44], 0],
    [[74, null, 0.3], 0],
    [[75], 0.32],
    [[81, null, 0.3], 0.32],
    [[82], 0],
  ],
  unease: [
    [[18, null, 0.3], 0],
    [[19], 0.2],
    [[19, null, 0.3], 0.2],
    [[20], 0],
    [[48, null, 0.3], 0],
    [[49], 0.2],
    [[49, null, 0.3], 0.2],
    [[50], 0],
    [[61, null, 0.3], 0],
    [[62], 0.22],
    [[63, null, 0.3], 0.22],
    [[64], 0],
    [[82, null, 0.3], 0],
    [[83], 0.24],
    [[83, null, 0.3], 0.24],
    [[84], 0],
    [[87, null, 0.3], 0],
    [[88], 0.22],
    [[88, null, 0.3], 0.22],
    [[88, null, 2], 0],
  ],
  garden: [
    [[35, null, 0.3], 0],
    [[36], 0.24],
    [[40, null, 0.3], 0.24],
    [[41], 0],
  ],
  // On the road under the olive tree, and before the grave.
  dusk: [
    [[46, null, 0.3], 0],
    [[47], 0.22],
    [[48, null, 0.3], 0.22],
    [[49], 0],
    [[49, null, 0.3], 0],
    [[50], 0.22],
    [[61, null, 0.3], 0.22],
    [[62], 0],
    [[63, null, 0.3], 0],
    [[64], 0.22],
    [[65, null, 0.3], 0.22],
    [[66], 0],
  ],
  green: [
    [[66, "Jesus", -0.8], 0],
    [[66, "Jesus", 0.6], 0.22],
    [[68, null, 0.3], 0.22],
    [[69], 0],
    [[70, null, 0.8], 0],
    [[70, null, 2.4], 0.3],
    [[73, null, 0.3], 0.3],
    [[74], 0],
    [[84, null, 0.3], 0],
    [[85], 0.28],
    [[85, null, 0.3], 0.28],
    [[86], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-dark", 0.8, 0.35, 0],
  ["light", [0, "named", -0.3], 0.2, 0],
  ["pluck", [1], 0.3, 0],
  ["steps", [2], 0.28, 0.1],
  ["gate", [2, "sent", 0], 0.2, -0.2],
  ["lyre-day", [4], 0.32, 0],
  ["light", [5, "glory", -0.2], 0.28, 0],
  ["stars", [7], 0.28, 0],
  ["steps", [9], 0.2, 0],
  ["knock", [11, "stone", 0], 0.25, 0.1],
  ["lyre-open", [12], 0.32, 0],
  ["gust", [14], 0.28, 0],
  ["stars", [16, "sleepeth", 0], 0.28, 0],
  ["breath", [19], 0.28, 0],
  ["lyre-dark", [21, null, 0.4], 0.35, 0],
  ["steps", [23], 0.28, 0],
  ["steps", [25], 0.25, 0],
  ["lyre-dark", [25, "lain", -0.4], 0.3, 0],
  ["crowd", [27], 0.18, 0],
  ["haste", [28], 0.25, 0],
  ["pluck", [33], 0.28, 0],
  ["rise", [35, "rise", 0], 0.25, 0],
  ["lyre-open", [36], 0.4, 0],
  ["light", [37, "life", -0.4], 0.32, 0],
  ["choir", [38], 0.24, 0],
  ["light", [40, "Christ", -0.2], 0.28, 0],
  ["pluck", [42], 0.25, 0],
  ["haste", [43, "arose", 0], 0.28, 0],
  ["leaves", [44], 0.25, 0],
  ["steps", [45, "followed", -0.2], 0.3, 0],
  ["lyre-dark", [47, "fell", -0.2], 0.3, 0],
  ["crowd", [49], 0.16, 0],
  ["breath", [49, "groaned", 0], 0.3, 0],
  ["steps", [53], 0.22, 0.1],
  ["lyre-dark", [53, null, 0.8], 0.4, 0],
  ["leaves", [54, null, 1.2], 0.25, 0],
  ["splash", [58], 0.18, 0],
  ["steps", [59, "cometh", 0], 0.28, 0],
  ["lyre-dark", [59, "cave", 0], 0.28, 0],
  ["gust", [63], 0.22, 0],
  ["pluck", [65, "believe", 0], 0.28, 0],
  ["creak", [66, "took", -0.3], 0.3, -0.1],
  ["thunder-far", [66, "stone", -0.2], 0.28, 0],
  ["light", [66, "lifted", -0.2], 0.3, 0],
  ["lyre-day", [67], 0.32, 0],
  ["gust", [69, "cried", -0.2], 0.4, 0],
  ["thunder-far", [70, null, 0.1], 0.3, 0],
  ["choir", [70, null, 1.2], 0.36, 0],
  ["crowd", [70, null, 2.4], 0.24, 0],
  ["lyre-day", [72, null, 0.6], 0.38, 0],
  ["steps", [72, null, 4.2], 0.25, 0],
  ["choir", [73, "believed", -0.3], 0.28, 0],
  ["steps", [74, "went", -0.2], 0.28, 0.1],
  ["shut", [75], 0.28, 0],
  ["crowd", [75, "council", 0], 0.2, 0],
  ["thunder-far", [77, "Romans", -0.2], 0.3, 0],
  ["lyre-dark", [79], 0.3, 0],
  ["lyre-dark", [81, "die", -0.3], 0.32, 0],
  ["rise", [82], 0.26, 0],
  ["steps", [82, "gather", 0], 0.22, 0],
  ["shut", [83], 0.35, 0],
  ["steps", [84, "went", 0], 0.25, 0],
  ["gust", [84, "wilderness", -0.2], 0.25, 0],
  ["stars", [84, "Ephraim", 0], 0.28, 0],
  ["pipe", [85], 0.3, 0],
  ["herd", [85, "country", 0], 0.16, 0.2],
  ["crowd", [86], 0.28, 0],
  ["gate", [88], 0.25, 0],
  ["stars", [88, null, 1.2], 0.35, 0],
  ["lyre-end", [88, null, 1.6], 0.9, 0],
];

export const JOHN_11: Story = {
  folder: "john-11",
  cover: "40-forth",
  lines,
  tones: TONES,
  god: TONES.dawn,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
