// Daniel 3 in pictures and sounds, on the words of the King James Version: the image of gold
// set up in the plain of Dura, the herald and the music, the three who do not fall down, the
// king's rage, the furnace heated seven times more, four walking loose in the fire, and the king's
// blessing. God is not shown, and neither is the fourth in the fire: there is only light. The image
// is a plain tall shape far off, without a face. The men the flame slew are not shown, only the
// flame over the empty ramp; what the decree threatens is told over the city.

import lines from "./daniel-3.json";
import { type At, BURN, type Scene, type Single, type Story } from "./film";
import { oklch, type Tone } from "./press";

// The second colour is the gold of the image all are told to worship, and then the fire of the
// furnace: never both in one picture.
const GOLD = oklch(0.8, 0.16, 80);
const FIRE = oklch(0.66, 0.21, 42);

const TONES = {
  plain: { paper: oklch(0.94, 0.06, 88), ink: oklch(0.24, 0.06, 42), ember: GOLD, dusk: 0 },
  city: { paper: oklch(0.9, 0.07, 68), ink: oklch(0.22, 0.06, 38), ember: GOLD, dusk: 0.15 },
  hall: { paper: oklch(0.9, 0.05, 78), ink: oklch(0.21, 0.06, 38), ember: GOLD, dusk: 0.2 },
  // Their answer, in the light from above.
  light: { paper: oklch(0.965, 0.05, 92), ink: oklch(0.23, 0.06, 42), ember: GOLD, dusk: 0 },
  rage: { paper: oklch(0.82, 0.08, 38), ink: oklch(0.16, 0.05, 24), ember: FIRE, dusk: 0.4 },
  furnace: { paper: oklch(0.84, 0.085, 58), ink: oklch(0.15, 0.05, 26), ember: FIRE, dusk: 0.4 },
  // In the midst of the fire.
  blaze: { paper: oklch(0.9, 0.1, 78), ink: oklch(0.14, 0.05, 26), ember: FIRE, dusk: 0.3 },
  // The fourth.
  glory: { paper: oklch(0.975, 0.06, 95), ink: oklch(0.2, 0.055, 34), ember: FIRE, dusk: 0.05 },
  day: { paper: oklch(0.95, 0.045, 95), ink: oklch(0.25, 0.06, 44), ember: FIRE, dusk: 0 },
  blessed: { paper: oklch(0.93, 0.07, 75), ink: oklch(0.22, 0.06, 36), ember: FIRE, dusk: 0.1 },
  // What the decree threatens.
  threat: { paper: oklch(0.8, 0.06, 32), ink: oklch(0.16, 0.05, 22), ember: FIRE, dusk: 0.45 },
  morning: { paper: oklch(0.95, 0.07, 84), ink: oklch(0.25, 0.07, 40), ember: GOLD, dusk: 0.05 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Babylon, and the image of gold set up in the plain of Dura.
  {
    art: "32-babylon",
    at: 0,
    tone: "city",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.65, 0.45, 1.3],
    ],
  },
  {
    art: "01-image",
    at: [0, "image", -0.4],
    tone: "plain",
    cam: [
      [0, 0.55, 0.5, 1],
      [1, 0.45, 0.45, 1.5],
    ],
  },
  {
    art: "01-image",
    at: [0, "set", -0.4],
    tone: "plain",
    cam: [
      [0, 0.43, 0.42, 1.9],
      [1, 0.5, 0.5, 1.15],
    ],
  },
  // The word goes out, and they come from every province.
  {
    art: "02-messengers",
    at: [1],
    tone: "city",
    cam: [
      [0, 0.45, 0.6, 1.3],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  {
    art: "03-roads",
    at: [1, "princes,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.25, 0.62, 1.5],
      [1, 0.6, 0.68, 1.5],
    ],
  },
  {
    art: "04-officials",
    at: [1, "judges,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.3, 0.55, 1.3],
      [1, 0.45, 0.55, 1.3],
    ],
  },
  {
    art: "03-roads",
    at: [1, "rulers", -0.3],
    tone: "plain",
    cam: [
      [0, 0.78, 0.72, 1.6],
      [1, 0.52, 0.5, 1.2],
    ],
  },
  {
    art: "01-image",
    at: [1, "dedication", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.48, 1.3],
      [1, 0.43, 0.43, 1.8],
    ],
  },
  {
    art: "04-officials",
    at: [2],
    tone: "plain",
    cam: [
      [0, 0.75, 0.55, 1.3],
      [1, 0.6, 0.5, 1.5],
    ],
  },
  {
    art: "04-officials",
    at: [2, "judges,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.4, 0.5, 1.6],
      [1, 0.25, 0.55, 1.4],
    ],
  },
  {
    art: "05-gathered",
    at: [2, "were", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.7, 1.3],
      [1, 0.5, 0.55, 1],
    ],
  },
  {
    art: "05-gathered",
    at: [2, "stood", -0.5],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.2],
      [1, 0.51, 0.42, 1.8],
    ],
  },
  // The herald, and the sound of the music.
  {
    art: "06-herald",
    at: [3],
    tone: "plain",
    cam: [
      [0, 0.35, 0.45, 1],
      [1, 0.25, 0.35, 1.3],
    ],
  },
  {
    art: "06-herald",
    at: [4],
    tone: "plain",
    cam: [
      [0, 0.25, 0.35, 1.3],
      [1, 0.6, 0.6, 1.3],
    ],
  },
  {
    art: "05-gathered",
    at: [5],
    tone: "plain",
    cam: [
      [0, 0.3, 0.68, 1.5],
      [1, 0.65, 0.68, 1.5],
    ],
  },
  {
    art: "07-musicians",
    at: [5, "cornet,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.2, 0.45, 1.5],
      [1, 0.78, 0.5, 1.5],
    ],
  },
  {
    art: "06-herald",
    at: [5, "fall", -0.5],
    tone: "plain",
    cam: [
      [0, 0.6, 0.6, 1.3],
      [1, 0.57, 0.4, 1.9],
    ],
  },
  {
    art: "06-herald",
    at: [6],
    tone: "plain",
    cam: [
      [0, 0.3, 0.2, 1.7],
      [1, 0.22, 0.35, 1.4],
    ],
  },
  {
    art: "08-furnace",
    at: [6, "cast", -0.5],
    tone: "furnace",
    cam: [
      [0, 0.45, 0.55, 1],
      [1, 0.6, 0.65, 1.5],
    ],
    spots: [
      [BURN, 0.6, 0.72, 0.08, 0.1, 0.03, 1.3],
      [BURN, 0.6, 0.14, 0.14, 0.12, 0.03, 1.3],
    ],
  },
  {
    art: "05-gathered",
    at: [7],
    tone: "plain",
    cam: [
      [0, 0.65, 0.6, 1.3],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "07-musicians",
    at: [7, "cornet,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.15, 0.35, 1.8],
      [0.5, 0.45, 0.5, 1.6],
      [1, 0.8, 0.5, 1.7],
    ],
  },
  {
    art: "09-bowed",
    at: [7, "fell", -0.4],
    tone: "plain",
    cam: [
      [0, 0.5, 0.7, 1.2],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  // Three are left standing.
  {
    art: "10-standing",
    at: [7, "Nebuchadnezzar", -0.2],
    tone: "plain",
    cam: [
      [0, 0.5, 0.6, 1],
      [1, 0.5, 0.5, 1.9],
    ],
  },
  // The accusers before the king.
  {
    art: "11-chaldeans",
    at: [8, "certain", -0.3],
    tone: "hall",
    cam: [
      [0, 0.35, 0.55, 1.1],
      [1, 0.5, 0.5, 1.3],
    ],
  },
  {
    art: "11-chaldeans",
    at: [10],
    tone: "hall",
    cam: [
      [0, 0.57, 0.62, 1.9],
      [1, 0.6, 0.58, 2.2],
    ],
  },
  {
    art: "11-chaldeans",
    at: [11],
    tone: "hall",
    cam: [
      [0, 0.6, 0.52, 1.6],
      [1, 0.67, 0.5, 2.4],
    ],
  },
  {
    art: "07-musicians",
    at: [11, "cornet,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.5, 1.3],
    ],
    told: true,
  },
  {
    art: "09-bowed",
    at: [11, "fall", -0.6],
    tone: "plain",
    cam: [
      [0, 0.3, 0.65, 1.5],
      [1, 0.65, 0.6, 1.5],
    ],
    told: true,
  },
  {
    art: "08-furnace",
    at: [12],
    tone: "furnace",
    cam: [
      [0, 0.6, 0.25, 1.5],
      [1, 0.6, 0.68, 1.5],
    ],
    told: true,
    spots: [
      [BURN, 0.6, 0.72, 0.08, 0.1, 0.03, 1.3],
      [BURN, 0.6, 0.14, 0.14, 0.12, 0.03, 1.3],
    ],
  },
  {
    art: "12-window",
    at: [13],
    tone: "hall",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.5, 0.4, 1.3],
    ],
  },
  {
    art: "10-standing",
    at: [13, "Shadrach,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 2.2],
      [1, 0.5, 0.48, 2.7],
    ],
    told: true,
  },
  {
    art: "12-window",
    at: [13, "they", -0.3],
    tone: "hall",
    cam: [
      [0, 0.5, 0.4, 1.3],
      [1, 0.62, 0.32, 2.2],
    ],
  },
  // The king's rage, and the three brought before him.
  {
    art: "13-rage",
    at: [14],
    tone: "rage",
    cam: [
      [0, 0.3, 0.45, 1.2],
      [1, 0.6, 0.5, 1.2],
    ],
  },
  {
    art: "14-brought",
    at: [14, "brought", -1],
    tone: "hall",
    cam: [
      [0, 0.5, 0.7, 1.3],
      [1, 0.5, 0.5, 1.5],
    ],
  },
  {
    art: "15-before",
    at: [15],
    tone: "hall",
    cam: [
      [0, 0.5, 0.6, 1],
      [1, 0.5, 0.5, 1.15],
    ],
  },
  {
    art: "15-before",
    at: [16],
    tone: "hall",
    cam: [
      [0, 0.5, 0.45, 1.4],
      [1, 0.5, 0.38, 1.9],
    ],
  },
  {
    art: "12-window",
    at: [16, "nor", -0.3],
    tone: "hall",
    cam: [
      [0, 0.65, 0.33, 2],
      [1, 0.6, 0.3, 2.6],
    ],
  },
  {
    art: "16-shadow",
    at: [17],
    tone: "hall",
    cam: [
      [0, 0.65, 0.25, 1.4],
      [1, 0.5, 0.7, 1.2],
    ],
  },
  {
    art: "07-musicians",
    at: [17, "cornet,", -0.3],
    tone: "plain",
    cam: [
      [0, 0.82, 0.5, 1.7],
      [1, 0.3, 0.42, 1.5],
    ],
    told: true,
  },
  {
    art: "09-bowed",
    at: [17, "fall", -0.5],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.5, 0.38, 1.9],
    ],
    told: true,
  },
  {
    art: "15-before",
    at: [17, "well:", -0.3],
    tone: "hall",
    cam: [
      [0, 0.48, 0.38, 2],
      [1, 0.5, 0.45, 1.5],
    ],
  },
  {
    art: "18-fury",
    at: [17, "cast", -0.8],
    tone: "rage",
    cam: [
      [0, 0.35, 0.45, 1.2],
      [1, 0.76, 0.42, 2],
    ],
    spots: [[BURN, 0.78, 0.38, 0.03, 0.04, 0.03, 1.3]],
  },
  {
    art: "16-shadow",
    at: [17, "who", -0.3],
    tone: "hall",
    cam: [
      [0, 0.5, 0.85, 1.8],
      [1, 0.6, 0.25, 1.5],
    ],
  },
  // Their answer.
  {
    art: "17-answer",
    at: [18],
    tone: "hall",
    cam: [
      [0, 0.5, 0.6, 1],
      [1, 0.5, 0.5, 1.2],
    ],
  },
  {
    art: "15-before",
    at: [19],
    tone: "hall",
    cam: [
      [0, 0.5, 0.7, 1.5],
      [1, 0.5, 0.55, 1.1],
    ],
  },
  {
    art: "17-answer",
    at: [20],
    tone: "light",
    cam: [
      [0, 0.5, 0.5, 1.3],
      [1, 0.5, 0.28, 1.4],
    ],
  },
  {
    art: "17-answer",
    at: [20, "and", -0.3],
    tone: "light",
    cam: [
      [0, 0.5, 0.3, 1.4],
      [1, 0.5, 0.5, 1.7],
    ],
  },
  {
    art: "15-before",
    at: [21],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1.2],
      [1, 0.5, 0.72, 1.5],
    ],
  },
  {
    art: "10-standing",
    at: [21, "nor", -0.3],
    tone: "plain",
    cam: [
      [0, 0.5, 0.5, 2.4],
      [1, 0.5, 0.45, 1.2],
    ],
  },
  // The furnace heated seven times more.
  {
    art: "13-rage",
    at: [22],
    tone: "rage",
    cam: [
      [0, 0.25, 0.35, 1.5],
      [1, 0.22, 0.3, 1.9],
    ],
  },
  {
    art: "18-fury",
    at: [22, "therefore", -0.3],
    tone: "rage",
    cam: [
      [0, 0.3, 0.4, 1.3],
      [1, 0.55, 0.45, 1.15],
    ],
    spots: [[BURN, 0.78, 0.38, 0.03, 0.04, 0.03, 1.3]],
  },
  {
    art: "19-stoking",
    at: [22, "heat", -0.6],
    tone: "furnace",
    cam: [
      [0, 0.5, 0.85, 2.2],
      [1, 0.55, 0.45, 1.2],
    ],
    spots: [
      [BURN, 0.55, 0.22, 0.1, 0.2, 0.03, 1.3],
      [BURN, 0.55, 0.83, 0.05, 0.06, 0.03, 1.3],
    ],
  },
  {
    art: "20-bound",
    at: [23],
    tone: "rage",
    cam: [
      [0, 0.15, 0.45, 1.5],
      [1, 0.8, 0.45, 1.5],
    ],
  },
  {
    art: "21-ramp",
    at: [23, "cast", -0.8],
    tone: "furnace",
    cam: [
      [0, 0.45, 0.7, 1.2],
      [1, 0.47, 0.42, 1.6],
    ],
    spots: [[BURN, 0.52, 0.18, 0.2, 0.14, 0.03, 1.3]],
  },
  {
    art: "20-bound",
    at: [24],
    tone: "rage",
    cam: [
      [0, 0.5, 0.55, 1.6],
      [1, 0.5, 0.35, 1.8],
    ],
  },
  {
    art: "21-ramp",
    at: [24, "cast", -0.8],
    tone: "furnace",
    cam: [
      [0, 0.47, 0.42, 1.9],
      [1, 0.5, 0.25, 1.6],
    ],
    spots: [[BURN, 0.52, 0.18, 0.2, 0.14, 0.03, 1.3]],
  },
  // The men who took them up are not shown: only the flame over the empty ramp.
  {
    art: "19-stoking",
    at: [25],
    tone: "furnace",
    cam: [
      [0, 0.55, 0.4, 1.4],
      [1, 0.55, 0.2, 1.8],
    ],
    spots: [
      [BURN, 0.55, 0.22, 0.1, 0.2, 0.03, 1.3],
      [BURN, 0.55, 0.83, 0.05, 0.06, 0.03, 1.3],
    ],
  },
  {
    art: "22-flame",
    at: [25, "flame", -0.5],
    tone: "blaze",
    cam: [
      [0, 0.7, 0.6, 1.3],
      [1, 0.45, 0.35, 1.1],
    ],
    spots: [[BURN, 0.5, 0.2, 0.3, 0.2, 0.03, 1.3]],
  },
  {
    art: "22-flame",
    at: [26],
    tone: "blaze",
    cam: [
      [0, 0.45, 0.25, 1.5],
      [1, 0.55, 0.4, 1.2],
    ],
    spots: [[BURN, 0.5, 0.2, 0.3, 0.2, 0.03, 1.3]],
  },
  {
    art: "23-midst",
    at: [26, "fell", -0.4],
    tone: "blaze",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.5, 0.85, 1.7],
    ],
    spots: [[BURN, 0.5, 0.5, 0.5, 0.3, 0.03, 1.3]],
  },
  // The king sees four.
  {
    art: "24-rose",
    at: [27],
    tone: "furnace",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.52, 0.5, 1.35],
    ],
    spots: [[BURN, 0.5, 0.4, 0.07, 0.05, 0.03, 1.3]],
  },
  {
    art: "23-midst",
    at: [28],
    tone: "blaze",
    cam: [
      [0, 0.5, 0.85, 1.8],
      [1, 0.5, 0.85, 2.1],
    ],
    spots: [[BURN, 0.5, 0.5, 0.5, 0.3, 0.03, 1.3]],
  },
  {
    art: "24-rose",
    at: [29],
    tone: "furnace",
    cam: [
      [0, 0.2, 0.6, 1.6],
      [1, 0.8, 0.6, 1.6],
    ],
    spots: [[BURN, 0.5, 0.4, 0.07, 0.05, 0.03, 1.3]],
  },
  {
    art: "25-walking",
    at: [32],
    tone: "blaze",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.52, 0.65, 1.5],
    ],
    spots: [
      [BURN, 0.22, 0.55, 0.12, 0.3, 0.03, 1.3],
      [BURN, 0.85, 0.55, 0.08, 0.3, 0.03, 1.3],
    ],
    rays: [0.66, 0.3, 0.07, 0],
  },
  // The fourth is only light.
  {
    art: "26-beside",
    at: [32, "form", -0.5],
    tone: "glory",
    cam: [
      [0, 0.3, 0.55, 1.25],
      [1, 0.78, 0.45, 1.6],
    ],
    spots: [
      [BURN, 0.95, 0.5, 0.05, 0.4, 0.03, 1.3],
      [BURN, 0.3, 0.12, 0.25, 0.1, 0.03, 1.3],
    ],
    rays: [0.8, 0.35, 0.08, 0],
  },
  {
    art: "27-near",
    at: [33],
    tone: "furnace",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.48, 0.6, 1.4],
    ],
    spots: [
      [BURN, 0.38, 0.55, 0.06, 0.15, 0.03, 1.3],
      [BURN, 0.6, 0.55, 0.06, 0.15, 0.03, 1.3],
    ],
  },
  {
    art: "27-near",
    at: [34],
    tone: "furnace",
    cam: [
      [0, 0.48, 0.62, 1.6],
      [1, 0.48, 0.6, 1.9],
    ],
    spots: [
      [BURN, 0.38, 0.55, 0.06, 0.15, 0.03, 1.3],
      [BURN, 0.6, 0.55, 0.06, 0.15, 0.03, 1.3],
    ],
  },
  {
    art: "26-beside",
    at: [34, "ye", -0.3],
    tone: "glory",
    cam: [
      [0, 0.78, 0.45, 1.5],
      [1, 0.3, 0.55, 1.4],
    ],
    spots: [
      [BURN, 0.95, 0.5, 0.05, 0.4, 0.03, 1.3],
      [BURN, 0.3, 0.12, 0.25, 0.1, 0.03, 1.3],
    ],
    rays: [0.8, 0.35, 0.08, 0],
  },
  {
    art: "28-forth",
    at: [34, "come", -0.3],
    tone: "blaze",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.6, 1.25],
    ],
    spots: [
      [BURN, 0.5, 0.08, 0.5, 0.07, 0.03, 1.3],
      [BURN, 0.05, 0.5, 0.05, 0.4, 0.03, 1.3],
      [BURN, 0.95, 0.5, 0.05, 0.4, 0.03, 1.3],
    ],
  },
  {
    art: "28-forth",
    at: [35],
    tone: "blaze",
    cam: [
      [0, 0.5, 0.72, 1.5],
      [1, 0.5, 0.68, 1.8],
    ],
    spots: [
      [BURN, 0.5, 0.08, 0.5, 0.07, 0.03, 1.3],
      [BURN, 0.05, 0.5, 0.05, 0.4, 0.03, 1.3],
      [BURN, 0.95, 0.5, 0.05, 0.4, 0.03, 1.3],
    ],
  },
  // No hurt on them.
  {
    art: "29-saw",
    at: [36],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.3, 0.55, 1.3],
    ],
  },
  {
    art: "29-saw",
    at: [36, "saw", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.55, 1.2],
      [1, 0.5, 0.5, 1.45],
    ],
  },
  {
    art: "29-saw",
    at: [36, "nor", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.35, 1.9],
      [1, 0.5, 0.33, 2.2],
    ],
  },
  {
    art: "30-coat",
    at: [36, "neither", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.4, 1.15],
      [0.5, 0.62, 0.42, 1.4],
      [1, 0.6, 0.75, 1.4],
    ],
  },
  // The king blesses their God.
  {
    art: "31-blessed",
    at: [37],
    tone: "blessed",
    cam: [
      [0, 0.45, 0.55, 1],
      [1, 0.27, 0.55, 1.3],
    ],
  },
  {
    art: "31-blessed",
    at: [38],
    tone: "blessed",
    cam: [
      [0, 0.3, 0.55, 1.4],
      [1, 0.5, 0.3, 1.3],
    ],
  },
  {
    art: "26-beside",
    at: [38, "who", -0.3],
    tone: "glory",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.75, 0.45, 1.5],
    ],
    spots: [
      [BURN, 0.95, 0.5, 0.05, 0.4, 0.03, 1.3],
      [BURN, 0.3, 0.12, 0.25, 0.1, 0.03, 1.3],
    ],
    rays: [0.8, 0.35, 0.08, 0],
  },
  {
    art: "17-answer",
    at: [38, "changed", -0.6],
    tone: "light",
    cam: [
      [0, 0.5, 0.5, 1.5],
      [1, 0.5, 0.45, 1.15],
    ],
  },
  {
    art: "10-standing",
    at: [38, "might", -0.6],
    tone: "plain",
    cam: [
      [0, 0.5, 0.48, 2.6],
      [1, 0.5, 0.5, 1.8],
    ],
  },
  {
    art: "31-blessed",
    at: [38, "except", -0.3],
    tone: "blessed",
    cam: [
      [0, 0.55, 0.3, 1.5],
      [1, 0.58, 0.22, 1.8],
    ],
  },
  // The king's new decree goes out; what it threatens is told over the city.
  {
    art: "02-messengers",
    at: [39],
    tone: "city",
    cam: [
      [0, 0.5, 0.4, 1.6],
      [1, 0.48, 0.55, 1.15],
    ],
  },
  {
    art: "02-messengers",
    at: [39, "which", -0.3],
    tone: "city",
    cam: [
      [0, 0.2, 0.6, 1.5],
      [1, 0.75, 0.6, 1.5],
    ],
  },
  {
    art: "32-babylon",
    at: [39, "shall", -0.3],
    tone: "threat",
    cam: [
      [0, 0.35, 0.5, 1.4],
      [1, 0.7, 0.42, 1.4],
    ],
  },
  {
    art: "31-blessed",
    at: [39, "because", -0.3],
    tone: "blessed",
    cam: [
      [0, 0.58, 0.25, 1.7],
      [1, 0.45, 0.5, 1.1],
    ],
  },
  // Promoted in the province of Babylon.
  {
    art: "33-promoted",
    at: [40],
    tone: "morning",
    cam: [
      [0, 0.62, 0.68, 1.4],
      [0.5, 0.62, 0.55, 1.2],
      [1, 0.68, 0.4, 1.25],
    ],
  },
  {
    art: "32-babylon",
    at: [40, null, 2.5],
    tone: "morning",
    cam: [
      [0, 0.7, 0.42, 1.4],
      [1, 0.5, 0.5, 1],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 2.2,
  2: 1.8,
  3: 2.4,
  4: 0.9,
  5: 1,
  6: 1.4,
  7: 2.6,
  8: 2.6,
  9: 1.2,
  10: 0.9,
  11: 1,
  12: 1.2,
  13: 1.4,
  14: 2.6,
  15: 1.8,
  16: 0.9,
  17: 1.4,
  18: 2.8,
  19: 0.9,
  20: 1.2,
  21: 1.4,
  22: 2.6,
  23: 1.6,
  24: 1.6,
  25: 1.8,
  26: 2,
  27: 3,
  28: 0.9,
  29: 1.2,
  30: 0.8,
  31: 1.2,
  32: 1,
  33: 2.8,
  34: 1,
  35: 2.2,
  36: 2.4,
  37: 2.6,
  38: 0.9,
  39: 1.6,
  40: 3,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The river by the city, at the beginning and at the end.
  river: [
    [0, 0.4],
    [5, 0.4],
    [[0], 0.2],
    [[0, "set", 0], 0],
    [[39, null, 0.6], 0],
    [[40], 0.3],
    [[40, null, 10], 0.25],
  ],
  // The wind over the plain of Dura.
  dry: [
    [[0, "image", -0.4], 0],
    [[0, "set", 0], 0.25],
    [[5, null, 0.3], 0.25],
    [[6, "cast", 0], 0.1],
    [[7], 0.25],
    [[8], 0.2],
    [[8, "certain", 0.6], 0],
  ],
  hall: [
    [[8, "certain", -0.3], 0],
    [[8, "certain", 0.6], 0.3],
    [[13, null, 0.3], 0.3],
    [[14], 0.15],
    [[14, "brought", -0.4], 0.3],
    [[21, "nor", -0.3], 0.3],
    [[22], 0.15],
    [[22, "heat", 0], 0],
  ],
  // What the herald, the accusers and the king threaten.
  unease: [
    [[5, null, 0.3], 0],
    [[6], 0.25],
    [[6, null, 0.3], 0.25],
    [[7], 0],
    [[11, null, 0.3], 0],
    [[12], 0.25],
    [[12, null, 0.3], 0.25],
    [[13], 0],
    [[13, null, 0.6], 0],
    [[14], 0.3],
    [[14, "brought", 0], 0.1],
    [[17, "cast", -0.8], 0.1],
    [[17, "cast", 0], 0.3],
    [[17, null, 0.3], 0.3],
    [[18], 0],
    [[21, null, 0.6], 0],
    [[22], 0.3],
    [[24, null, 0.3], 0.3],
    [[25], 0.15],
    [[26, null, 0.6], 0],
    [[39, "shall", -0.3], 0],
    [[39, "shall", 0.4], 0.25],
    [[39, "because", -0.3], 0.25],
    [[39, "because", 0.6], 0],
  ],
  // The furnace: told of, heated, and at last only embers.
  fire: [
    [[6, "cast", -0.5], 0],
    [[6, "cast", 0.3], 0.3],
    [[6, null, 0.3], 0.3],
    [[7], 0],
    [[11, null, 0.3], 0],
    [[12], 0.25],
    [[12, null, 0.3], 0.25],
    [[13], 0],
    [[17, "cast", -0.8], 0],
    [[17, "cast", 0], 0.2],
    [[17, "who", -0.3], 0.2],
    [[17, "who", 0.6], 0],
    [[22, "therefore", -0.3], 0],
    [[22, "heat", 0], 0.35],
    [[23], 0.2],
    [[23, "cast", -0.4], 0.4],
    [[24], 0.2],
    [[24, "cast", -0.4], 0.45],
    [[25, "flame", -0.5], 0.45],
    [[25, "flame", 0.2], 0.6],
    [[26, null, 0.3], 0.5],
    [[27], 0.3],
    [[31, null, 0.3], 0.3],
    [[32], 0.4],
    [[32, "form", -0.5], 0.4],
    [[32, "form", 0.5], 0.15],
    [[33], 0.35],
    [[35, null, 0.3], 0.35],
    [[36], 0.1],
    [[36, "saw", 0], 0],
    [[36, null, 0.6], 0],
    [[37], 0.12],
    [[38, "who", -0.3], 0.12],
    [[38, "who", 0.6], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["haste", [1, "sent", -0.2], 0.25, 0],
  ["steps", [1, "princes,", -0.2], 0.25, -0.2],
  ["crowd", [2, "were", -0.2], 0.25, 0],
  ["horn", [3], 0.35, 0],
  ["horn", [5, "cornet,", -0.4], 0.3, -0.3],
  ["pipe", [5, "flute,", -0.2], 0.25, 0.2],
  ["pluck", [5, "harp,", -0.1], 0.3, 0],
  ["lyre-dark", [6, "cast", -0.4], 0.3, 0],
  ["horn", [7, "cornet,", -0.4], 0.35, 0.3],
  ["pipe", [7, "flute,", -0.2], 0.3, -0.2],
  ["pluck", [7, "harp,", -0.1], 0.3, 0],
  ["crowd", [7, "fell", -0.3], 0.35, 0],
  ["lyre-dark", [7, "Nebuchadnezzar", -0.2], 0.25, 0],
  ["steps", [8, "certain", -0.2], 0.25, 0],
  ["horn", [11, "cornet,", -0.4], 0.15, 0],
  ["haste", [14, "commanded", -0.2], 0.3, 0],
  ["steps", [14, "brought", -0.8], 0.3, 0],
  ["horn", [17, "cornet,", -0.4], 0.15, 0],
  ["lyre-dark", [17, "who", -0.3], 0.3, 0],
  ["light", [20], 0.3, 0],
  ["lyre-day", [21, "nor", -0.3], 0.3, 0],
  ["gust", [22, "heat", -0.5], 0.4, 0],
  ["steps", [23, "cast", -0.8], 0.3, 0],
  ["burst", [25, "flame", -0.4], 0.5, 0],
  ["thunder-far", [26, "fell", -0.3], 0.35, 0],
  ["rise", [27, "rose", -0.3], 0.3, 0],
  ["light", [32, "four", -0.3], 0.35, 0],
  ["choir", [32, "form", -0.4], 0.3, 0],
  ["steps", [33, "came", -0.2], 0.25, 0],
  ["lyre-day", [35, "came", -0.3], 0.4, 0],
  ["crowd", [36], 0.2, 0],
  ["choir", [38, "who", -0.3], 0.25, 0],
  ["horn", [39], 0.25, 0],
  ["haste", [39, "every", -0.2], 0.2, 0.2],
  ["steps", [40], 0.25, 0],
  ["lyre-end", [40, null, 0.8], 0.9, 0],
];

export const DANIEL_3: Story = {
  folder: "daniel-3",
  cover: "26-beside",
  lines,
  tones: TONES,
  god: TONES.glory,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
