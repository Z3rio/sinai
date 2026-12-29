// Acts 2 in pictures and sounds, on the words of the King James Version: the day of Pentecost, the
// languages of every nation, Peter's words to the city, and the first of the believers. The wind is
// wind and the fire is fire: one great flame that parts, and a small one over each, never a dove and
// never a figure. Joel's blood and fire and smoke are a red moon, far fires and a sky; the cross is
// only far off, in Mark 15's own drawings, and he whom God raised is seen from behind, or is light.
// What Peter tells of has mostly been drawn before, and those drawings are used again.

import lines from "./acts-2.json";
import { type At, BURN, type Scene, type Single, type Story, SWELL, WIND } from "./film";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels and Acts. The second colour is the fire that came
// down that morning, and at the end the lamps in the houses of those who believed. In drawings from
// the Gospels it is the gold of the one who, Peter says, has shed it forth.
const FIRE = oklch(0.75, 0.185, 52);
const GOLD = oklch(0.8, 0.16, 78);
const GLOW = oklch(0.86, 0.15, 84);
const MOON = oklch(0.6, 0.2, 32);

const TONES = {
  // The morning of the feast, and the upper room.
  dawn: { paper: oklch(0.94, 0.07, 68), ink: oklch(0.23, 0.08, 270), ember: FIRE, dusk: 0.05 },
  room: { paper: oklch(0.88, 0.05, 80), ink: oklch(0.17, 0.055, 270), ember: FIRE, dusk: 0.25 },
  wind: { paper: oklch(0.92, 0.04, 235), ink: oklch(0.22, 0.075, 264), ember: FIRE, dusk: 0.08 },
  fire: { paper: oklch(0.88, 0.085, 62), ink: oklch(0.15, 0.06, 278), ember: FIRE, dusk: 0.3 },
  // The city, and the crowd before the house.
  day: { paper: oklch(0.96, 0.05, 90), ink: oklch(0.26, 0.075, 262), ember: FIRE, dusk: 0 },
  square: { paper: oklch(0.94, 0.06, 78), ink: oklch(0.23, 0.075, 266), ember: FIRE, dusk: 0.05 },
  shade: { paper: oklch(0.84, 0.045, 60), ink: oklch(0.16, 0.055, 274), ember: FIRE, dusk: 0.3 },
  // The lands they came from.
  east: { paper: oklch(0.93, 0.035, 240), ink: oklch(0.25, 0.07, 262), ember: FIRE, dusk: 0 },
  green: { paper: oklch(0.94, 0.06, 115), ink: oklch(0.26, 0.07, 250), ember: FIRE, dusk: 0 },
  sand: { paper: oklch(0.94, 0.08, 74), ink: oklch(0.26, 0.08, 272), ember: FIRE, dusk: 0 },
  sea: { paper: oklch(0.94, 0.045, 215), ink: oklch(0.27, 0.085, 256), ember: FIRE, dusk: 0 },
  sunset: { paper: oklch(0.89, 0.09, 55), ink: oklch(0.2, 0.075, 274), ember: FIRE, dusk: 0.2 },
  // Joel, and the signs in the sky.
  joel: { paper: oklch(0.87, 0.05, 70), ink: oklch(0.2, 0.06, 268), ember: FIRE, dusk: 0.2 },
  poured: { paper: oklch(0.95, 0.055, 100), ink: oklch(0.24, 0.075, 256), ember: GLOW, dusk: 0.03 },
  night: { paper: oklch(0.79, 0.045, 258), ink: oklch(0.13, 0.055, 268), ember: FIRE, dusk: 0.42 },
  signs: {
    paper: oklch(0.72, 0.06, 35),
    ink: oklch(0.11, 0.045, 285),
    ember: oklch(0.68, 0.2, 42),
    dusk: 0.45,
  },
  eclipse: { paper: oklch(0.8, 0.035, 250), ink: oklch(0.12, 0.05, 270), ember: FIRE, dusk: 0.4 },
  moon: { paper: oklch(0.72, 0.05, 20), ink: oklch(0.11, 0.045, 280), ember: MOON, dusk: 0.45 },
  // What Peter tells of him, in the drawings of the Gospels.
  storm: { paper: oklch(0.84, 0.04, 225), ink: oklch(0.16, 0.06, 262), ember: GOLD, dusk: 0.3 },
  memory: { paper: oklch(0.94, 0.045, 118), ink: oklch(0.27, 0.07, 252), ember: GOLD, dusk: 0.03 },
  grey: { paper: oklch(0.82, 0.025, 265), ink: oklch(0.17, 0.05, 268), ember: GOLD, dusk: 0.35 },
  tomb: { paper: oklch(0.74, 0.045, 262), ink: oklch(0.12, 0.05, 272), ember: GLOW, dusk: 0.45 },
  morning: { paper: oklch(0.95, 0.065, 85), ink: oklch(0.26, 0.075, 262), ember: GOLD, dusk: 0 },
  peace: { paper: oklch(0.93, 0.07, 82), ink: oklch(0.18, 0.06, 272), ember: GOLD, dusk: 0.12 },
  glory: { paper: oklch(0.98, 0.045, 92), ink: oklch(0.28, 0.075, 260), ember: GLOW, dusk: 0 },
  // King David, and the empty throne.
  david: { paper: oklch(0.93, 0.07, 62), ink: oklch(0.21, 0.08, 280), ember: GLOW, dusk: 0.08 },
  kingnight: {
    paper: oklch(0.82, 0.05, 268),
    ink: oklch(0.14, 0.065, 276),
    ember: GLOW,
    dusk: 0.38,
  },
  throne: { paper: oklch(0.9, 0.05, 80), ink: oklch(0.15, 0.055, 276), ember: GLOW, dusk: 0.25 },
  // The water, and the houses after it.
  water: { paper: oklch(0.96, 0.045, 200), ink: oklch(0.27, 0.085, 254), ember: FIRE, dusk: 0 },
  evening: { paper: oklch(0.88, 0.08, 58), ink: oklch(0.19, 0.075, 274), ember: FIRE, dusk: 0.22 },
  lamp: { paper: oklch(0.87, 0.085, 72), ink: oklch(0.14, 0.05, 276), ember: FIRE, dusk: 0.34 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // The feast of the first fruits.
  {
    art: "01-pentecost",
    at: 0,
    tone: "dawn",
    cam: [
      [0, 0.5, 0.521, 1.02],
      [1, 0.46, 0.563, 1.35],
    ],
  },
  // All with one accord in one place.
  {
    art: "02-oneplace",
    at: [0, "they", -0.4],
    tone: "room",
    cam: [
      [0, 0.5, 0.591, 1.02],
      [1, 0.5, 0.628, 1.3],
    ],
  },
  // A sound from heaven, as of a rushing mighty wind.
  {
    art: "03-wind",
    at: [1, "came", -0.4],
    tone: "wind",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.55, 0.42, 1.3],
    ],
    spots: [
      [WIND, 0.62, 0.2, 0.5, 0.3, 0.016, 1.3],
      [WIND, 0.12, 0.45, 0.2, 0.2, 0.02, 1.6],
    ],
  },
  {
    art: "04-filled",
    at: [1, "filled", -0.4],
    tone: "wind",
    cam: [
      [0, 0.42, 0.578, 1.3],
      [1, 0.55, 0.546, 1.05],
    ],
    spots: [
      [WIND, 0.5, 0.22, 1, 0.3, 0.016, 1.4],
      [WIND, 0.5, 0.6, 1, 0.12, 0.012, 1.5],
    ],
  },
  // Cloven tongues like as of fire.
  {
    art: "05-tongues",
    at: [2],
    tone: "fire",
    cam: [
      [0, 0.49, 0.28, 1.45],
      [1, 0.5, 0.5, 1.05],
    ],
    spots: [
      [BURN, 0.49, 0.15, 0.14, 0.3, 0.03, 1.2],
      [BURN, 0.5, 0.34, 0.8, 0.2, 0.02, 1.2],
    ],
  },
  // And it sat upon each of them.
  {
    art: "06-sat",
    at: [2, "sat", -0.5],
    tone: "fire",
    cam: [
      [0, 0.32, 0.5, 1.6],
      [1, 0.5, 0.55, 1.12],
    ],
    spots: [
      [BURN, 0.5, 0.355, 0.64, 0.07, 0.03, 1.2],
      [BURN, 0.5, 0.49, 0.8, 0.07, 0.03, 1.4],
    ],
  },
  {
    art: "06-sat",
    at: [3],
    tone: "fire",
    cam: [
      [0, 0.5, 0.55, 1.12],
      [1, 0.62, 0.53, 1.45],
    ],
    spots: [
      [BURN, 0.5, 0.355, 0.64, 0.07, 0.03, 1.2],
      [BURN, 0.5, 0.49, 0.8, 0.07, 0.03, 1.4],
    ],
  },
  {
    art: "07-spoke",
    at: [3, "began", -0.5],
    tone: "fire",
    cam: [
      [0, 0.5, 0.521, 1.02],
      [1, 0.5, 0.558, 1.3],
    ],
    spots: [
      [BURN, 0.5, 0.33, 0.74, 0.07, 0.025, 1.2],
      [BURN, 0.5, 0.47, 0.82, 0.07, 0.025, 1.4],
    ],
  },
  // Out of every nation under heaven.
  {
    art: "08-packs",
    at: [4],
    tone: "day",
    cam: [
      [0, 0.36, 0.46, 1.3],
      [1, 0.64, 0.46, 1.12],
    ],
  },
  {
    art: "09-street",
    at: [4, "devout", -0.4],
    tone: "day",
    cam: [
      [0, 0.42, 0.506, 1.08],
      [1, 0.55, 0.538, 1.35],
    ],
  },
  // The multitude came together.
  {
    art: "10-noised",
    at: [5],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1.03],
      [1, 0.56, 0.42, 1.4],
    ],
  },
  {
    art: "11-below",
    at: [5, "confounded,", -0.5],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.52, 0.4, 1.3],
    ],
    spots: [[BURN, 0.52, 0.18, 0.3, 0.07, 0.03, 1.3]],
  },
  {
    art: "12-amazed",
    at: [6],
    tone: "square",
    cam: [
      [0, 0.5, 0.436, 1.02],
      [1, 0.5, 0.486, 1.45],
    ],
  },
  // Are not all these which speak Galilaeans?
  {
    art: "mark-4/10-alone",
    at: [7],
    tone: "memory",
    cam: [
      [0, 0.5, 0.5, 1.25],
      [1, 0.47, 0.62, 1.7],
    ],
  },
  // Our own tongue, wherein we were born.
  {
    art: "13-cradle",
    at: [8],
    tone: "sunset",
    cam: [
      [0, 0.5, 0.581, 1.05],
      [1, 0.37, 0.634, 1.55],
    ],
  },
  // Parthians, and Medes, and Elamites.
  {
    art: "14-parthia",
    at: [9],
    tone: "east",
    cam: [
      [0, 0.35, 0.55, 1.4],
      [1, 0.56, 0.44, 1.15],
    ],
  },
  {
    art: "15-rivers",
    at: [9, "Mesopotamia,", -0.7],
    tone: "green",
    cam: [
      [0, 0.35, 0.55, 1.3],
      [1, 0.52, 0.42, 1.1],
    ],
    spots: [[SWELL, 0.22, 0.72, 0.3, 0.3, 0.012, 1]],
  },
  {
    art: "16-cones",
    at: [9, "Cappadocia,", -0.5],
    tone: "sand",
    cam: [
      [0, 0.3, 0.36, 1.3],
      [1, 0.56, 0.5, 1.25],
    ],
  },
  {
    art: "genesis-37/32-egypt",
    at: [10, "Egypt,", -0.6],
    tone: "sand",
    cam: [
      [0, 0.3, 0.45, 1.15],
      [1, 0.69, 0.76, 1.7],
    ],
  },
  {
    art: "17-cyrene",
    at: [10, "Libya", -0.5],
    tone: "sea",
    cam: [
      [0, 0.72, 0.3, 1.4],
      [1, 0.56, 0.5, 1.12],
    ],
    spots: [[SWELL, 0.6, 0.72, 0.6, 0.2, 0.016, 1.1]],
  },
  {
    art: "18-rome",
    at: [10, "strangers", -0.4],
    tone: "green",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.44, 0.57, 1.5],
    ],
  },
  {
    art: "19-crete",
    at: [11, "Cretes", -1.8],
    tone: "sea",
    cam: [
      [0, 0.5, 0.5, 1.03],
      [1, 0.46, 0.43, 1.3],
    ],
    spots: [[SWELL, 0.5, 0.72, 1, 0.3, 0.025, 1.1]],
  },
  {
    art: "20-arabia",
    at: [11, "Arabians,", -0.3],
    tone: "sunset",
    cam: [
      [0, 0.55, 0.581, 1.08],
      [1, 0.55, 0.617, 1.4],
    ],
  },
  {
    art: "11-below",
    at: [12],
    tone: "square",
    cam: [
      [0, 0.3, 0.617, 1.2],
      [1, 0.62, 0.639, 1.42],
    ],
    spots: [[BURN, 0.52, 0.18, 0.3, 0.07, 0.03, 1.3]],
  },
  // What meaneth this?
  {
    art: "12-amazed",
    at: [12, "doubt,", -0.4],
    tone: "square",
    cam: [
      [0, 0.4, 0.494, 1.55],
      [1, 0.6, 0.473, 1.3],
    ],
  },
  // Others mocking.
  {
    art: "21-mocking",
    at: [14],
    tone: "shade",
    cam: [
      [0, 0.5, 0.511, 1.02],
      [1, 0.46, 0.548, 1.3],
    ],
  },
  // Peter, standing up with the eleven.
  {
    art: "23-stood",
    at: [16],
    tone: "day",
    cam: [
      [0, 0.5, 0.486, 1.02],
      [1, 0.43, 0.532, 1.4],
    ],
    spots: [[BURN, 0.5, 0.32, 0.94, 0.07, 0.025, 1.2]],
  },
  {
    art: "24-peter",
    at: [16, "lifted", -0.4],
    tone: "day",
    cam: [
      [0, 0.52, 0.46, 1.02],
      [1, 0.52, 0.36, 1.3],
    ],
    spots: [[BURN, 0.5, 0.085, 0.04, 0.08, 0.03, 1.2]],
  },
  {
    art: "25-fromcrowd",
    at: [17],
    tone: "square",
    cam: [
      [0, 0.46, 0.35, 1.22],
      [1, 0.5, 0.42, 1.02],
    ],
    spots: [
      [BURN, 0.33, 0.11, 0.4, 0.04, 0.02, 1.3],
      [BURN, 0.545, 0.04, 0.03, 0.05, 0.03, 1.2],
    ],
  },
  {
    art: "10-noised",
    at: [17, "dwell", -0.4],
    tone: "square",
    cam: [
      [0, 0.6, 0.4, 1.8],
      [1, 0.52, 0.45, 1.15],
    ],
  },
  // These are not drunken: the jars are still sealed.
  {
    art: "22-wine",
    at: [18],
    tone: "shade",
    cam: [
      [0, 0.45, 0.42, 1.3],
      [1, 0.58, 0.46, 1.15],
    ],
  },
  {
    art: "26-thirdhour",
    at: [18, "seeing", -0.4],
    tone: "day",
    cam: [
      [0, 0.42, 0.56, 1.12],
      [1, 0.54, 0.66, 1.4],
    ],
  },
  // Spoken by the prophet Joel.
  {
    art: "27-joel",
    at: [19],
    tone: "joel",
    cam: [
      [0, 0.5, 0.541, 1.02],
      [1, 0.5, 0.578, 1.3],
    ],
    spots: [[WIND, 0.5, 0.15, 1, 0.3, 0.012, 0.8]],
  },
  // I will pour out of my Spirit upon all flesh.
  {
    art: "28-poured",
    at: [20, "last", -0.4],
    tone: "poured",
    cam: [
      [0, 0.5, 0.34, 1.25],
      [1, 0.5, 0.57, 1.05],
    ],
  },
  {
    art: "29-prophesy",
    at: [20, "sons", -0.5],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.483, 1],
      [1, 0.5, 0.503, 1.13],
    ],
    spots: [
      [BURN, 0.392, 0.19, 0.04, 0.09, 0.03, 1.2],
      [BURN, 0.6, 0.2, 0.04, 0.09, 0.03, 1.4],
    ],
  },
  {
    art: "30-visions",
    at: [20, "young", -0.4],
    tone: "night",
    cam: [
      [0, 0.22, 0.5, 1.03],
      [1, 0.82, 0.47, 1.12],
    ],
    spots: [[BURN, 0.207, 0.41, 0.03, 0.08, 0.03, 1.2]],
  },
  {
    art: "31-dreams",
    at: [20, "old", -0.5],
    tone: "night",
    cam: [
      [0, 0.42, 0.581, 1.05],
      [1, 0.5, 0.626, 1.45],
    ],
    spots: [[BURN, 0.485, 0.475, 0.04, 0.1, 0.03, 1.2]],
  },
  // On my servants and on my handmaidens.
  {
    art: "32-servants",
    at: [21],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.618, 1],
      [1, 0.5, 0.634, 1.1],
    ],
    spots: [
      [BURN, 0.4, 0.285, 0.03, 0.07, 0.03, 1.2],
      [BURN, 0.58, 0.315, 0.03, 0.07, 0.03, 1.4],
    ],
  },
  {
    art: "28-poured",
    at: [21, "pour", -0.5],
    tone: "poured",
    cam: [
      [0, 0.5, 0.57, 1.05],
      [1, 0.48, 0.585, 1.3],
    ],
  },
  // Wonders in heaven above.
  {
    art: "job-38/31-mazzaroth",
    at: [22],
    tone: "night",
    cam: [
      [0, 0.34, 0.36, 1.5],
      [1, 0.66, 0.3, 1.5],
    ],
  },
  // Fire, and vapour of smoke.
  {
    art: "33-smoke",
    at: [22, "signs", -0.4],
    tone: "signs",
    cam: [
      [0, 0.5, 0.555, 1.03],
      [1, 0.45, 0.595, 1.35],
    ],
    spots: [
      [BURN, 0.1, 0.6, 0.12, 0.14, 0.03, 1.3],
      [BURN, 0.43, 0.6, 0.14, 0.16, 0.03, 1.2],
      [BURN, 0.755, 0.6, 0.1, 0.12, 0.03, 1.4],
      [WIND, 0.5, 0.2, 1, 0.45, 0.016, 0.8],
    ],
  },
  {
    art: "34-sun",
    at: [23],
    tone: "eclipse",
    cam: [
      [0, 0.5, 0.3, 1.35],
      [1, 0.5, 0.42, 1.05],
    ],
    spots: [[SWELL, 0.5, 0.85, 0.5, 0.2, 0.014, 1]],
  },
  // And the moon into blood.
  {
    art: "35-moon",
    at: [23, "moon", -0.4],
    tone: "moon",
    cam: [
      [0, 0.5, 0.42, 1.05],
      [1, 0.5, 0.3, 1.35],
    ],
    spots: [[SWELL, 0.5, 0.82, 0.4, 0.24, 0.02, 1]],
  },
  // Whosoever shall call on the name of the Lord.
  {
    art: "matthew-14/33-sinking",
    at: [24],
    tone: "storm",
    cam: [
      [0, 0.5, 0.42, 1.2],
      [1, 0.55, 0.38, 1.6],
    ],
    spots: [[SWELL, 0.5, 0.72, 1, 0.4, 0.02, 1.1]],
  },
  {
    art: "matthew-14/34-hand",
    at: [24, "Lord", -0.3],
    tone: "storm",
    cam: [
      [0, 0.55, 0.4, 1.15],
      [1, 0.45, 0.4, 1.6],
    ],
    spots: [[SWELL, 0.4, 0.78, 0.8, 0.4, 0.02, 1.1]],
  },
  // Ye men of Israel, hear these words.
  {
    art: "24-peter",
    at: [25],
    tone: "day",
    cam: [
      [0, 0.52, 0.36, 1.3],
      [1, 0.55, 0.44, 1.04],
    ],
    spots: [[BURN, 0.5, 0.085, 0.04, 0.08, 0.03, 1.2]],
  },
  // Jesus of Nazareth.
  {
    art: "luke-2/31-nazareth",
    at: [25, "Jesus", -0.4],
    tone: "memory",
    cam: [
      [0, 0.48, 0.58, 1.6],
      [1, 0.6, 0.4, 1.15],
    ],
  },
  {
    art: "matthew-14/17-sick",
    at: [25, "approved", -0.4],
    tone: "memory",
    cam: [
      [0, 0.46, 0.6, 1.1],
      [1, 0.47, 0.61, 1.18],
    ],
  },
  {
    art: "john-11/40-forth",
    at: [25, "signs,", -0.4],
    tone: "memory",
    cam: [
      [0, 0.5, 0.46, 1.02],
      [1, 0.495, 0.42, 1.35],
    ],
  },
  {
    art: "matthew-14/38-hem",
    at: [25, "midst", -0.5],
    tone: "memory",
    cam: [
      [0, 0.5, 0.42, 1.15],
      [1, 0.5, 0.38, 1.5],
    ],
  },
  // Only far off.
  {
    art: "mark-15/17-golgotha",
    at: [26],
    tone: "grey",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.38, 0.3, 1.5],
    ],
  },
  {
    art: "mark-15/20-three",
    at: [26, "ye", -0.4],
    tone: "grey",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.6, 0.52, 1.5],
    ],
  },
  {
    art: "mark-15/24-darkness",
    at: [26, "crucified", -0.5],
    tone: "grey",
    cam: [
      [0, 0.5, 0.4, 1],
      [1, 0.4, 0.6, 1.3],
    ],
  },
  // Whom God hath raised up.
  {
    art: "luke-24/05-risen",
    at: [27],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.47, 0.46, 1.35],
    ],
  },
  {
    art: "john-20/07-clothes",
    at: [27, "because", -0.4],
    tone: "tomb",
    cam: [
      [0, 0.45, 0.55, 1.1],
      [1, 0.4, 0.58, 1.5],
    ],
  },
  // David speaketh concerning him.
  {
    art: "36-david",
    at: [28],
    tone: "david",
    cam: [
      [0, 0.5, 0.591, 1.02],
      [1, 0.5, 0.622, 1.25],
    ],
  },
  // He is on my right hand: light.
  {
    art: "36-david",
    at: [28, "right", -0.8],
    tone: "david",
    cam: [
      [0, 0.56, 0.42, 1.3],
      [1, 0.66, 0.34, 1.45],
    ],
  },
  {
    art: "37-harp",
    at: [29],
    tone: "david",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.54, 0.42, 1.35],
    ],
  },
  // Thou wilt not leave my soul in hell.
  {
    art: "john-20/02-stone",
    at: [30],
    tone: "tomb",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.66, 0.55, 1.6],
    ],
  },
  // The ways of life.
  {
    art: "job-38/18-lightdwells",
    at: [31],
    tone: "david",
    cam: [
      [0, 0.56, 0.66, 1.5],
      [1, 0.5, 0.38, 1.3],
    ],
  },
  {
    art: "25-fromcrowd",
    at: [32],
    tone: "square",
    cam: [
      [0, 0.5, 0.27, 1.55],
      [1, 0.5, 0.4, 1.06],
    ],
    spots: [
      [BURN, 0.33, 0.11, 0.4, 0.04, 0.02, 1.3],
      [BURN, 0.545, 0.04, 0.03, 0.05, 0.03, 1.2],
    ],
  },
  // His sepulchre is with us unto this day.
  {
    art: "38-sepulchre",
    at: [32, "patriarch", -0.4],
    tone: "shade",
    cam: [
      [0, 0.45, 0.481, 1.05],
      [1, 0.6, 0.526, 1.45],
    ],
  },
  // God had sworn with an oath to him.
  {
    art: "39-oath",
    at: [33],
    tone: "kingnight",
    cam: [
      [0, 0.5, 0.466, 1.02],
      [1, 0.55, 0.501, 1.28],
    ],
  },
  // The throne is empty but for the light.
  {
    art: "40-throne",
    at: [33, "Christ", -0.6],
    tone: "throne",
    cam: [
      [0, 0.5, 0.5, 1.03],
      [1, 0.5, 0.42, 1.35],
    ],
  },
  {
    art: "39-oath",
    at: [34, "He", -1],
    tone: "kingnight",
    cam: [
      [0, 0.62, 0.503, 1.3],
      [1, 0.52, 0.471, 1.05],
    ],
  },
  {
    art: "luke-24/05-risen",
    at: [34, "resurrection", -0.5],
    tone: "morning",
    cam: [
      [0, 0.44, 0.44, 1.5],
      [1, 0.435, 0.45, 1.8],
    ],
  },
  // This Jesus hath God raised up.
  {
    art: "luke-24/36-midst",
    at: [35],
    tone: "peace",
    cam: [
      [0, 0.5, 0.6, 1.02],
      [1, 0.5, 0.585, 1.1],
    ],
    spots: [
      [BURN, 0.087, 0.267, 0.015, 0.045, 0.03, 1.3],
      [BURN, 0.236, 0.354, 0.01, 0.035, 0.03, 1.2],
      [BURN, 0.774, 0.354, 0.01, 0.035, 0.03, 1.4],
      [BURN, 0.933, 0.267, 0.015, 0.045, 0.03, 1.3],
    ],
  },
  // Whereof we all are witnesses.
  {
    art: "luke-24/47-witnesses",
    at: [35, "whereof", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.497, 1.04],
      [1, 0.5, 0.523, 1.25],
    ],
  },
  // Exalted.
  {
    art: "luke-24/51-cloud",
    at: [36],
    tone: "glory",
    cam: [
      [0, 0.5, 0.48, 1.02],
      [1, 0.5, 0.3, 1.35],
    ],
  },
  {
    art: "05-tongues",
    at: [36, "promise", -0.5],
    tone: "fire",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.49, 0.36, 1.3],
    ],
    spots: [
      [BURN, 0.49, 0.15, 0.14, 0.3, 0.03, 1.2],
      [BURN, 0.5, 0.34, 0.8, 0.2, 0.02, 1.2],
    ],
  },
  // This, which ye now see and hear.
  {
    art: "23-stood",
    at: [36, "this,", -0.6],
    tone: "day",
    cam: [
      [0, 0.44, 0.536, 1.45],
      [1, 0.5, 0.496, 1.08],
    ],
    spots: [[BURN, 0.5, 0.32, 0.94, 0.07, 0.025, 1.2]],
  },
  // David is not ascended.
  {
    art: "38-sepulchre",
    at: [37],
    tone: "shade",
    cam: [
      [0, 0.66, 0.46, 1.7],
      [1, 0.55, 0.48, 1.15],
    ],
  },
  // Sit thou on my right hand.
  {
    art: "40-throne",
    at: [37, "Lord,", -1.2],
    tone: "throne",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.46, 1.1],
    ],
  },
  // Thy footstool.
  {
    art: "41-footstool",
    at: [38],
    tone: "throne",
    cam: [
      [0, 0.5, 0.42, 1.05],
      [1, 0.46, 0.5, 1.35],
    ],
  },
  // All the house of Israel.
  {
    art: "42-israel",
    at: [39],
    tone: "day",
    cam: [
      [0, 0.48, 0.4, 1.55],
      [1, 0.5, 0.5, 1.04],
    ],
    spots: [[BURN, 0.49, 0.35, 0.18, 0.04, 0.015, 1.3]],
  },
  {
    art: "mark-15/20-three",
    at: [39, "whom", -0.4],
    tone: "grey",
    cam: [
      [0, 0.6, 0.52, 1.5],
      [1, 0.55, 0.47, 1.15],
    ],
  },
  // Both Lord and Christ.
  {
    art: "luke-24/50-blessed",
    at: [39, "both", -0.5],
    tone: "glory",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.4, 1.7],
    ],
  },
  // Pricked in their heart.
  {
    art: "43-pricked",
    at: [40],
    tone: "shade",
    cam: [
      [0, 0.5, 0.485, 1.04],
      [1, 0.5, 0.527, 1.4],
    ],
  },
  // What shall we do?
  {
    art: "44-whatshall",
    at: [41],
    tone: "square",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.56, 0.4, 1.3],
    ],
    spots: [[BURN, 0.587, 0.11, 0.02, 0.05, 0.03, 1.2]],
  },
  {
    art: "45-camedown",
    at: [42],
    tone: "square",
    cam: [
      [0, 0.5, 0.585, 1.02],
      [1, 0.5, 0.6, 1.12],
    ],
    spots: [[BURN, 0.497, 0.285, 0.04, 0.09, 0.03, 1.2]],
  },
  {
    art: "46-pool",
    at: [43, "baptized", -0.5],
    tone: "water",
    cam: [
      [0, 0.5, 0.45, 1.05],
      [1, 0.55, 0.55, 1.35],
    ],
    spots: [[SWELL, 0.5, 0.62, 0.5, 0.3, 0.012, 0.9]],
  },
  // The gift of the Holy Ghost.
  {
    art: "06-sat",
    at: [43, "receive", -0.5],
    tone: "fire",
    cam: [
      [0, 0.5, 0.53, 1.5],
      [1, 0.5, 0.55, 1.08],
    ],
    spots: [
      [BURN, 0.5, 0.355, 0.64, 0.07, 0.03, 1.2],
      [BURN, 0.5, 0.49, 0.8, 0.07, 0.03, 1.4],
    ],
  },
  // Unto you, and to your children.
  {
    art: "47-children",
    at: [44],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.48, 0.4, 1.15],
    ],
  },
  {
    art: "luke-24/46-nations",
    at: [44, "afar", -0.6],
    tone: "day",
    cam: [
      [0, 0.5, 0.42, 1.8],
      [1, 0.5, 0.47, 1.1],
    ],
  },
  {
    art: "44-whatshall",
    at: [45],
    tone: "square",
    cam: [
      [0, 0.6, 0.34, 1.6],
      [1, 0.54, 0.45, 1.12],
    ],
    spots: [[BURN, 0.587, 0.11, 0.02, 0.05, 0.03, 1.2]],
  },
  {
    art: "45-camedown",
    at: [46],
    tone: "square",
    cam: [
      [0, 0.5, 0.6, 1.14],
      [1, 0.5, 0.585, 1.02],
    ],
    spots: [[BURN, 0.497, 0.285, 0.04, 0.09, 0.03, 1.2]],
  },
  // They that gladly received his word.
  {
    art: "48-baptized",
    at: [47],
    tone: "water",
    cam: [
      [0, 0.45, 0.511, 1.02],
      [1, 0.42, 0.553, 1.35],
    ],
    spots: [
      [SWELL, 0.5, 0.66, 0.8, 0.3, 0.014, 1.1],
      [BURN, 0.86, 0.27, 0.28, 0.3, 0.012, 1.3],
    ],
  },
  {
    art: "49-rising",
    at: [47, "were", -0.3],
    tone: "water",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.5, 0.44, 1.2],
    ],
    spots: [
      [SWELL, 0.5, 0.75, 1, 0.26, 0.016, 1.1],
      [BURN, 0.502, 0.16, 0.04, 0.11, 0.03, 1.2],
    ],
  },
  // About three thousand souls.
  {
    art: "50-threethousand",
    at: [47, "added", -0.6],
    tone: "evening",
    cam: [
      [0, 0.36, 0.55, 1.35],
      [1, 0.5, 0.45, 1.03],
    ],
    spots: [[SWELL, 0.55, 0.92, 0.6, 0.16, 0.014, 1]],
  },
  // The apostles' doctrine and fellowship.
  {
    art: "51-doctrine",
    at: [48],
    tone: "day",
    cam: [
      [0, 0.5, 0.521, 1.02],
      [1, 0.49, 0.567, 1.4],
    ],
  },
  {
    art: "52-bread",
    at: [48, "breaking", -0.4],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.56, 1.3],
    ],
    spots: [[BURN, 0.455, 0.64, 0.06, 0.12, 0.04, 1.3]],
  },
  {
    art: "53-prayers",
    at: [48, "prayers.", -0.4],
    tone: "evening",
    cam: [
      [0, 0.5, 0.485, 1.04],
      [1, 0.5, 0.527, 1.4],
    ],
  },
  {
    art: "54-wonders",
    at: [49],
    tone: "day",
    cam: [
      [0, 0.5, 0.581, 1.02],
      [1, 0.5, 0.607, 1.2],
    ],
  },
  // All things common.
  {
    art: "55-common",
    at: [50],
    tone: "day",
    cam: [
      [0, 0.36, 0.42, 1.35],
      [1, 0.6, 0.46, 1.15],
    ],
  },
  {
    art: "56-sold",
    at: [51],
    tone: "evening",
    cam: [
      [0, 0.48, 0.476, 1.05],
      [1, 0.5, 0.517, 1.4],
    ],
  },
  // As every man had need.
  {
    art: "57-parted",
    at: [51, "parted", -0.4],
    tone: "lamp",
    cam: [
      [0, 0.4, 0.4, 1.05],
      [1, 0.55, 0.44, 1.35],
    ],
  },
  {
    art: "luke-24/54-temple",
    at: [52],
    tone: "day",
    cam: [
      [0, 0.5, 0.55, 1.04],
      [1, 0.5, 0.572, 1.2],
    ],
  },
  // From house to house.
  {
    art: "58-houses",
    at: [52, "breaking", -0.4],
    tone: "evening",
    cam: [
      [0, 0.5, 0.481, 1.02],
      [1, 0.5, 0.527, 1.4],
    ],
    spots: [
      [BURN, 0.065, 0.33, 0.04, 0.08, 0.04, 1.3],
      [BURN, 0.945, 0.34, 0.04, 0.08, 0.04, 1.4],
      [BURN, 0.35, 0.295, 0.03, 0.05, 0.03, 1.3],
      [BURN, 0.735, 0.29, 0.03, 0.05, 0.03, 1.2],
    ],
  },
  {
    art: "59-gladness",
    at: [52, "eat", -0.4],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.42, 1.02],
      [1, 0.5, 0.48, 1.22],
    ],
    spots: [
      [BURN, 0.315, 0.25, 0.04, 0.07, 0.04, 1.3],
      [BURN, 0.52, 0.255, 0.04, 0.07, 0.04, 1.2],
      [BURN, 0.72, 0.25, 0.04, 0.07, 0.04, 1.4],
    ],
  },
  {
    art: "53-prayers",
    at: [53],
    tone: "evening",
    cam: [
      [0, 0.5, 0.531, 1.45],
      [1, 0.5, 0.488, 1.06],
    ],
  },
  // Added to the church daily: the lights go on from house to house.
  {
    art: "60-lamps",
    at: [53, "Lord", -0.6],
    tone: "night",
    cam: [
      [0, 0.5, 0.44, 1.7],
      [1, 0.5, 0.5, 1.03],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6.2,
  1: 3,
  2: 2.6,
  3: 2.4,
  4: 3,
  5: 1.6,
  6: 1.6,
  8: 1.2,
  9: 1.4,
  10: 0.8,
  11: 2.2,
  12: 1.6,
  13: 0.6,
  14: 1.6,
  15: 0.5,
  16: 2,
  17: 1,
  18: 1.4,
  19: 1.2,
  20: 1.6,
  21: 1.2,
  22: 1.4,
  23: 1.4,
  24: 1.6,
  25: 2.2,
  26: 1.6,
  27: 2,
  28: 1.8,
  29: 1.2,
  30: 1.4,
  31: 1.4,
  32: 1.8,
  33: 1.4,
  34: 1.2,
  35: 1.4,
  36: 1.4,
  37: 1.6,
  38: 0.8,
  39: 1.8,
  40: 2.6,
  41: 0.9,
  42: 1.4,
  43: 0.5,
  44: 1.4,
  45: 1.4,
  46: 0.6,
  47: 2.4,
  48: 2.4,
  49: 1.6,
  50: 1.4,
  51: 1.2,
  52: 1.6,
  53: 1.6,
};

const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The fields before the city, and the lands far off.
  garden: [
    [0, 0.3],
    [[0, null, -1.6], 0.3],
    [[0, null, 0.6], 0],
    [[43, null, 0.3], 0],
    [[44], 0.2],
    [[44, null, 0.3], 0.2],
    [[45], 0],
    [[47, null, 0.3], 0],
    [[48], 0.18],
    [[48, null, 0.3], 0.18],
    [[49], 0],
  ],
  green: [
    [[24, null, 0.3], 0],
    [[25], 0.22],
    [[25, null, 0.3], 0.22],
    [[26], 0],
    [[30, null, 0.3], 0],
    [[31], 0.24],
    [[31, null, 0.3], 0.24],
    [[32], 0],
    [[51, null, 0.3], 0],
    [[52], 0.2],
    [[52, null, 0.3], 0.2],
    [[53], 0],
  ],
  dry: [
    [[8, null, 0.3], 0],
    [[9], 0.24],
    [[10, null, 0.3], 0.24],
    [[11], 0],
    [[18, null, 0.3], 0],
    [[19], 0.24],
    [[19, null, 0.3], 0.24],
    [[20], 0],
    [[37, null, 0.3], 0],
    [[38], 0.16],
    [[39, null, 0.3], 0.16],
    [[40], 0],
  ],
  sea: [
    [[10, null, 0.3], 0],
    [[11], 0.22],
    [[11, null, 0.3], 0.22],
    [[12], 0],
    [[22, null, 0.3], 0],
    [[23], 0.3],
    [[24, null, 0.3], 0.3],
    [[25], 0],
  ],
  // The square full of people.
  dusk: [
    [[11, null, 0.3], 0],
    [[12], 0.16],
    [[18, null, 0.3], 0.16],
    [[19], 0],
    [[39, null, 0.3], 0],
    [[40], 0.2],
    [[42, null, 0.3], 0.2],
    [[43], 0],
    [[44, null, 0.3], 0],
    [[45], 0.18],
    [[46, null, 0.3], 0.18],
    [[47], 0],
  ],
  unease: [
    [[21, null, 0.3], 0],
    [[22], 0.24],
    [[22, null, 0.3], 0.24],
    [[23], 0],
    [[25, null, 0.3], 0],
    [[26], 0.24],
    [[26, null, 0.3], 0.24],
    [[27], 0],
  ],
  hall: [
    [[26, null, 0.3], 0],
    [[27], 0.2],
    [[27, null, 0.3], 0.2],
    [[28], 0],
    [[29, null, 0.3], 0],
    [[30], 0.22],
    [[30, null, 0.3], 0.22],
    [[31], 0],
    [[31, null, 0.3], 0],
    [[32], 0.16],
    [[37, null, 0.3], 0.16],
    [[38], 0],
  ],
  river: [
    [[46, null, 0.3], 0],
    [[47], 0.3],
    [[47, null, 0.3], 0.3],
    [[48], 0],
  ],
  night: [
    [[19, null, 0.3], 0],
    [[20], 0.14],
    [[20, null, 0.3], 0.14],
    [[21], 0],
    [[53, null, -3], 0],
    [[53, null, 0], 0.26],
    [[53, null, 12], 0.26],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["steps", 3, 0.22, 0],
  ["rise", [0, null, 0.4], 0.3, 0],
  ["gust", [1, null, -7.4], 0.4, -0.2],
  ["gust", [1, "came", 0], 0.5, 0.2],
  ["creak", [1, "wind", 0], 0.24, 0.1],
  ["gust", [1, "filled", -0.2], 0.42, 0],
  ["burst", [2, null, -6], 0.32, 0],
  ["light", [2, "cloven", -0.4], 0.45, 0],
  ["fire", [2, "fire,", -0.3], 0.22, 0],
  ["choir", [2, "sat", -0.3], 0.34, 0],
  ["stars", [2, null, 0.3], 0.3, 0],
  ["lyre-day", [3, "began", -0.3], 0.42, 0],
  ["crowd", [3, "tongues,", -0.4], 0.26, 0],
  ["pluck", [4], 0.25, 0],
  ["steps", [4, "devout", 0], 0.24, 0],
  ["haste", [5], 0.34, 0],
  ["crowd", [5, "multitude", -0.2], 0.28, 0],
  ["cradle", [8, "tongue,", -0.4], 0.24, 0],
  ["pipe", [9], 0.26, 0],
  ["river", [9, "Mesopotamia,", -0.5], 0.2, 0],
  ["herd", [9, "Cappadocia,", -0.3], 0.18, 0.2],
  ["pipe", [10, "Egypt,", -0.4], 0.22, 0],
  ["wings", [11], 0.22, 0.2],
  ["stars", [11, "Arabians,", 0], 0.24, 0],
  ["pluck", [13], 0.24, 0],
  ["crowd", [14], 0.24, 0.1],
  ["steps", [16], 0.26, 0],
  ["lyre-day", [16, "lifted", -0.3], 0.42, 0],
  ["creak", [18], 0.18, 0],
  ["thunder-far", [19, "prophet", -0.3], 0.26, 0],
  ["rain", [20, "pour", -0.4], 0.24, 0],
  ["choir", [20, "Spirit", -0.3], 0.3, 0],
  ["lyre-day", [20, "daughters", -0.4], 0.34, 0],
  ["light", [20, "visions,", -0.4], 0.32, 0],
  ["stars", [20, "dream", -0.3], 0.3, 0],
  ["splash", [21, "handmaidens", 0], 0.12, 0],
  ["choir", [21, "Spirit;", -0.4], 0.26, 0],
  ["stars", [22, "wonders", -0.2], 0.3, 0],
  ["fire", [22, "fire,", -0.5], 0.28, 0],
  ["thunder-far", [23], 0.34, 0],
  ["deep", [23, "moon", -0.3], 0.3, 0],
  ["splash", [24], 0.26, 0],
  ["light", [24, "saved.", -0.4], 0.32, 0],
  ["lyre-open", [25, "Jesus", -0.3], 0.35, 0],
  ["thunder-far", [26, "crucified", -0.4], 0.32, 0],
  ["lyre-day", [27], 0.42, 0],
  ["light", [27, "raised", -0.4], 0.4, 0],
  ["lyre-open", [28], 0.4, 0],
  ["stars", [28, "right", -0.4], 0.28, 0],
  ["lyre-day", [29], 0.4, 0],
  ["lyre-dark", [30], 0.3, 0],
  ["light", [31, "joy", -0.4], 0.32, 0],
  ["shut", [32, "sepulchre", -0.2], 0.2, 0],
  ["stars", [33, "sworn", -0.3], 0.32, 0],
  ["choir", [33, "Christ", -0.4], 0.26, 0],
  ["light", [34, "resurrection", -0.4], 0.34, 0],
  ["lyre-day", [35], 0.36, 0],
  ["choir", [36, "exalted,", -0.6], 0.34, 0],
  ["gust", [36, "Holy", -0.3], 0.26, 0],
  ["choir", [37, "LORD", -0.3], 0.26, 0],
  ["sword", [38, "footstool.", -0.3], 0.14, 0],
  ["horn", [39], 0.2, 0],
  ["lyre-day", [39, "Lord", -0.3], 0.42, 0],
  ["breath", [40, "pricked", -0.2], 0.3, 0],
  ["crowd", [41], 0.26, 0],
  ["steps", [42], 0.24, 0],
  ["splash", [43, "baptized", -0.3], 0.16, 0],
  ["light", [43, "gift", -0.4], 0.34, 0],
  ["wings", [44, "afar", -0.2], 0.2, 0.2],
  ["splash", [47, "baptized:", 0.1], 0.3, 0],
  ["lyre-day", [47, "added", -0.4], 0.42, 0],
  ["crowd", [47, "thousand", -0.2], 0.24, 0],
  ["pluck", [48, "breaking", -0.2], 0.28, 0],
  ["stars", [48, "prayers.", -0.2], 0.26, 0],
  ["lyre-open", [49, "wonders", -0.4], 0.34, 0],
  ["pluck", [50], 0.24, 0],
  ["steps", [51], 0.22, 0],
  ["crowd", [52, "temple,", -0.3], 0.16, 0],
  ["gate", [52, "house", -0.2], 0.2, 0],
  ["lyre-day", [52, "gladness", -0.4], 0.36, 0],
  ["choir", [53], 0.3, 0],
  ["light", [53, "added", -0.4], 0.32, 0],
  ["stars", [53, "daily", -0.2], 0.28, 0],
  ["lyre-end", [53, null, 3], 0.9, 0],
];

export const ACTS_2: Story = {
  folder: "acts-2",
  cover: "05-tongues",
  lines,
  tones: TONES,
  god: TONES.joel,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
