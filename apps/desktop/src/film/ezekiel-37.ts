// Ezekiel 37 in pictures and sounds, on the words of the King James Version: the valley full of
// dry bones, the noise and the shaking, the four winds and the breath, the host that stands up,
// the graves and the way home, the two sticks that become one in the hand, and the sanctuary in
// the midst of them for evermore. God is not shown: the hand of the LORD is a wind, his word a
// light in a break of the clouds. The bones lie far off and small, long bones and ribs, never a
// skull. Sinews, flesh and skin are told over the valley and are not drawn: before the breath the
// dead are rows of covered forms, far off. The graves are closed, with the wind going over them.

import lines from "./ezekiel-37.json";
import { type At, type Scene, type Single, type Story, SWAY, WIND } from "./film";
import { oklch, type Tone } from "./press";

// The second colour is the breath of God and nothing else: the wind that carries the prophet and
// comes from the four winds, and the light his word comes in.
const BREATH = oklch(0.76, 0.16, 75);

const TONES = {
  valley: { paper: oklch(0.92, 0.045, 80), ink: oklch(0.23, 0.04, 52), ember: BREATH, dusk: 0.08 },
  noon: { paper: oklch(0.955, 0.035, 92), ink: oklch(0.25, 0.04, 58), ember: BREATH, dusk: 0 },
  // While the LORD speaks.
  word: { paper: oklch(0.975, 0.055, 92), ink: oklch(0.23, 0.045, 55), ember: BREATH, dusk: 0 },
  shaking: { paper: oklch(0.84, 0.05, 52), ink: oklch(0.17, 0.04, 32), ember: BREATH, dusk: 0.35 },
  // Bone to his bone, and no breath in them.
  still: { paper: oklch(0.86, 0.02, 250), ink: oklch(0.19, 0.03, 258), ember: BREATH, dusk: 0.3 },
  wind: { paper: oklch(0.9, 0.055, 78), ink: oklch(0.2, 0.045, 42), ember: BREATH, dusk: 0.15 },
  host: { paper: oklch(0.945, 0.06, 88), ink: oklch(0.22, 0.05, 45), ember: BREATH, dusk: 0.05 },
  // The far land, where they say their hope is lost.
  exile: { paper: oklch(0.82, 0.04, 255), ink: oklch(0.17, 0.04, 262), ember: BREATH, dusk: 0.4 },
  graves: { paper: oklch(0.85, 0.035, 68), ink: oklch(0.18, 0.035, 42), ember: BREATH, dusk: 0.35 },
  road: { paper: oklch(0.9, 0.06, 68), ink: oklch(0.21, 0.045, 38), ember: BREATH, dusk: 0.2 },
  land: { paper: oklch(0.935, 0.06, 105), ink: oklch(0.23, 0.05, 140), ember: BREATH, dusk: 0.05 },
  roof: { paper: oklch(0.9, 0.055, 60), ink: oklch(0.2, 0.045, 30), ember: BREATH, dusk: 0.22 },
  // The idols they shall defile themselves with no more.
  ruin: { paper: oklch(0.8, 0.045, 30), ink: oklch(0.16, 0.04, 20), ember: BREATH, dusk: 0.45 },
  evening: { paper: oklch(0.89, 0.07, 65), ink: oklch(0.2, 0.05, 32), ember: BREATH, dusk: 0.2 },
  glory: { paper: oklch(0.965, 0.06, 92), ink: oklch(0.22, 0.05, 42), ember: BREATH, dusk: 0 },
} satisfies Record<string, Tone>;

const DUST: Scene["bits"] = [3, 0.05, 0.9, 0.16];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // The hand of the LORD is a wind.
  {
    art: "01-carried",
    at: 0,
    tone: "wind",
    cam: [
      [0, 0.5, 0.32, 1.25],
      [1, 0.5, 0.58, 1],
    ],
    spots: [[WIND, 0.5, 0.3, 1, 0.4, 0.016, 1.3]],
  },
  {
    art: "01-carried",
    at: [0, "carried", -0.3],
    tone: "wind",
    cam: [
      [0, 0.5, 0.62, 1.3],
      [1, 0.49, 0.72, 2.1],
    ],
    spots: [[WIND, 0.5, 0.3, 1, 0.4, 0.016, 1.3]],
  },
  // The valley which was full of bones.
  {
    art: "02-valley",
    at: [0, "set", -0.4],
    tone: "valley",
    cam: [
      [0, 0.5, 0.62, 1.6],
      [1, 0.5, 0.42, 1],
    ],
  },
  {
    art: "03-round",
    at: [1],
    tone: "valley",
    cam: [
      [0, 0.5, 0.55, 1.3],
      [1, 0.62, 0.5, 1.6],
    ],
  },
  {
    art: "02-valley",
    at: [1, "behold,", -0.3],
    tone: "valley",
    cam: [
      [0, 0.3, 0.45, 1.7],
      [1, 0.68, 0.35, 1.7],
    ],
  },
  {
    art: "04-dry",
    at: [1, "lo,", -0.3],
    tone: "noon",
    cam: [
      [0, 0.5, 0.3, 1.2],
      [1, 0.5, 0.6, 1.5],
    ],
  },
  // Can these bones live?
  {
    art: "05-asked",
    at: [2],
    tone: "valley",
    cam: [
      [0, 0.3, 0.58, 1],
      [1, 0.58, 0.28, 1.35],
    ],
    rays: [0.61, 0.15, 0.045, 1],
  },
  {
    art: "06-answer",
    at: [4],
    tone: "valley",
    cam: [
      [0, 0.5, 0.55, 1],
      [1, 0.48, 0.68, 1.6],
    ],
  },
  // The word to say to the bones.
  {
    art: "05-asked",
    at: [5],
    tone: "valley",
    cam: [
      [0, 0.6, 0.2, 1.9],
      [1, 0.45, 0.45, 1.2],
    ],
    rays: [0.61, 0.15, 0.045, 1],
  },
  {
    art: "04-dry",
    at: [6, "O", -0.3],
    tone: "noon",
    cam: [
      [0, 0.3, 0.62, 1.9],
      [1, 0.7, 0.58, 1.9],
    ],
    told: true,
  },
  {
    art: "06-answer",
    at: [7],
    tone: "valley",
    cam: [
      [0, 0.48, 0.7, 1.7],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  {
    art: "02-valley",
    at: [7, "Behold,", -0.3],
    tone: "valley",
    cam: [
      [0, 0.5, 0.3, 1.8],
      [1, 0.5, 0.5, 1.3],
    ],
    told: true,
  },
  // Sinews, flesh and skin are told over the valley.
  {
    art: "03-round",
    at: [8],
    tone: "valley",
    cam: [
      [0, 0.25, 0.55, 1.8],
      [1, 0.5, 0.55, 1.8],
    ],
    told: true,
  },
  {
    art: "04-dry",
    at: [8, "cover", -0.3],
    tone: "noon",
    cam: [
      [0, 0.6, 0.55, 1.6],
      [1, 0.45, 0.5, 1.2],
    ],
    told: true,
  },
  {
    art: "05-asked",
    at: [8, "put", -0.3],
    tone: "valley",
    cam: [
      [0, 0.55, 0.3, 1.4],
      [1, 0.61, 0.17, 2],
    ],
    rays: [0.61, 0.15, 0.045, 1],
  },
  // So I prophesied: a noise, and a shaking.
  {
    art: "07-prophesy",
    at: [9],
    tone: "valley",
    cam: [
      [0, 0.42, 0.5, 1],
      [1, 0.3, 0.72, 1.6],
    ],
  },
  {
    art: "08-shaking",
    at: [9, "noise,", -0.4],
    tone: "shaking",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.55, 0.58, 1.5],
    ],
    bits: DUST,
    spots: [[SWAY, 0.5, 0.55, 1, 0.8, 0.006, 14]],
  },
  // Bone to his bone.
  {
    art: "09-together",
    at: [9, "bones", -0.3],
    tone: "still",
    cam: [
      [0, 0.5, 0.62, 1.7],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  {
    art: "09-together",
    at: [10],
    tone: "still",
    cam: [
      [0, 0.35, 0.45, 1.5],
      [1, 0.62, 0.35, 1.9],
    ],
  },
  // They are covered, and there is no breath in them.
  {
    art: "10-lying",
    at: [10, "skin", -0.3],
    tone: "still",
    cam: [
      [0, 0.6, 0.5, 1.1],
      [1, 0.5, 0.4, 1.5],
    ],
  },
  {
    art: "10-lying",
    at: [10, "but", -0.3],
    tone: "still",
    cam: [
      [0, 0.32, 0.5, 1.9],
      [1, 0.68, 0.45, 1.9],
    ],
  },
  // Prophesy unto the wind.
  {
    art: "05-asked",
    at: [11],
    tone: "valley",
    cam: [
      [0, 0.5, 0.4, 1.3],
      [1, 0.6, 0.2, 1.8],
    ],
    rays: [0.61, 0.15, 0.045, 1],
  },
  {
    art: "10-lying",
    at: [12, "say", -0.3],
    tone: "still",
    cam: [
      [0, 0.5, 0.35, 1.6],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  // The four winds.
  {
    art: "12-fourwinds",
    at: [12, "Come", -0.4],
    tone: "wind",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.47, 1.5],
    ],
    told: true,
    spots: [[WIND, 0.5, 0.5, 1, 1, 0.014, 1.3]],
  },
  {
    art: "10-lying",
    at: [12, "breathe", -0.3],
    tone: "still",
    cam: [
      [0, 0.65, 0.45, 1.7],
      [1, 0.4, 0.5, 1.4],
    ],
    told: true,
  },
  // The breath comes into them.
  {
    art: "11-tothewind",
    at: [13],
    tone: "valley",
    cam: [
      [0, 0.48, 0.6, 1],
      [1, 0.47, 0.5, 1.5],
    ],
  },
  {
    art: "13-breath",
    at: [13, "breath", -0.4],
    tone: "wind",
    cam: [
      [0, 0.3, 0.5, 1.5],
      [1, 0.7, 0.5, 1.5],
    ],
    spots: [[WIND, 0.5, 0.5, 1, 0.3, 0.014, 1.3]],
  },
  {
    art: "14-rising",
    at: [13, "lived,", -0.3],
    tone: "wind",
    cam: [
      [0, 0.65, 0.55, 1.8],
      [1, 0.4, 0.52, 1.2],
    ],
    spots: [[WIND, 0.5, 0.5, 1, 0.3, 0.012, 1.3]],
  },
  // An exceeding great army.
  {
    art: "15-army",
    at: [13, "exceeding", -0.3],
    tone: "host",
    cam: [
      [0, 0.5, 0.62, 1.4],
      [1, 0.5, 0.42, 1],
    ],
    spots: [[WIND, 0.35, 0.1, 0.7, 0.15, 0.012, 1.3]],
  },
  {
    art: "15-army",
    at: [14],
    tone: "host",
    cam: [
      [0, 0.62, 0.3, 1.7],
      [1, 0.4, 0.27, 1.7],
    ],
    spots: [[WIND, 0.35, 0.1, 0.7, 0.15, 0.012, 1.3]],
  },
  // The whole house of Israel, in a far land.
  {
    art: "16-exiles",
    at: [15, "behold,", -0.3],
    tone: "exile",
    cam: [
      [0, 0.4, 0.6, 1.2],
      [1, 0.6, 0.5, 1.3],
    ],
    told: true,
  },
  {
    art: "16-exiles",
    at: [15, "our", -0.3],
    tone: "exile",
    cam: [
      [0, 0.75, 0.33, 2],
      [1, 0.5, 0.5, 1.3],
    ],
    told: true,
  },
  {
    art: "16-exiles",
    at: [16],
    tone: "exile",
    cam: [
      [0, 0.3, 0.7, 1.7],
      [1, 0.7, 0.68, 1.7],
    ],
    told: true,
  },
  // The graves are closed: the wind goes over them.
  {
    art: "17-graves",
    at: [16, "Behold,", -0.3],
    tone: "graves",
    cam: [
      [0, 0.45, 0.5, 1],
      [1, 0.7, 0.35, 1.5],
    ],
    told: true,
    spots: [[WIND, 0.45, 0.16, 1, 0.2, 0.012, 1.3]],
  },
  {
    art: "17-graves",
    at: [16, "cause", -0.3],
    tone: "graves",
    cam: [
      [0, 0.3, 0.22, 1.6],
      [1, 0.72, 0.25, 1.6],
    ],
    told: true,
    spots: [[WIND, 0.45, 0.16, 1, 0.2, 0.012, 1.3]],
  },
  {
    art: "18-road",
    at: [16, "bring", -0.3],
    tone: "road",
    cam: [
      [0, 0.3, 0.62, 1.3],
      [1, 0.6, 0.38, 1.4],
    ],
    told: true,
  },
  {
    art: "15-army",
    at: [17],
    tone: "host",
    cam: [
      [0, 0.3, 0.55, 1.6],
      [1, 0.7, 0.5, 1.6],
    ],
    told: true,
    spots: [[WIND, 0.35, 0.1, 0.7, 0.15, 0.012, 1.3]],
  },
  {
    art: "17-graves",
    at: [17, "when", -0.3],
    tone: "graves",
    cam: [
      [0, 0.7, 0.3, 1.6],
      [1, 0.5, 0.45, 1],
    ],
    told: true,
    spots: [[WIND, 0.45, 0.16, 1, 0.2, 0.012, 1.3]],
  },
  {
    art: "14-rising",
    at: [18],
    tone: "wind",
    cam: [
      [0, 0.35, 0.5, 1.5],
      [1, 0.65, 0.52, 1.5],
    ],
    told: true,
    spots: [[WIND, 0.5, 0.5, 1, 0.3, 0.012, 1.3]],
  },
  // Their own land.
  {
    art: "19-land",
    at: [18, "place", -0.4],
    tone: "land",
    cam: [
      [0, 0.45, 0.6, 1.2],
      [1, 0.65, 0.4, 1.3],
    ],
    told: true,
    spots: [[WIND, 0.68, 0.15, 0.6, 0.15, 0.01, 1.3]],
  },
  {
    art: "19-land",
    at: [18, "then", -0.3],
    tone: "land",
    cam: [
      [0, 0.8, 0.25, 1.7],
      [1, 0.6, 0.2, 1.5],
    ],
    told: true,
    spots: [[WIND, 0.68, 0.15, 0.6, 0.15, 0.01, 1.3]],
  },
  // The word comes again: two sticks.
  {
    art: "20-word",
    at: [19],
    tone: "roof",
    cam: [
      [0, 0.3, 0.62, 1],
      [1, 0.45, 0.42, 1.3],
    ],
    rays: [0.61, 0.12, 0.045, 1],
  },
  {
    art: "20-word",
    at: [20],
    tone: "roof",
    cam: [
      [0, 0.58, 0.25, 1.7],
      [1, 0.4, 0.6, 1.5],
    ],
    rays: [0.61, 0.12, 0.045, 1],
  },
  {
    art: "21-notches",
    at: [20, "take", -0.3],
    tone: "roof",
    cam: [
      [0, 0.4, 0.42, 1.1],
      [1, 0.55, 0.38, 1.5],
    ],
  },
  {
    art: "22-sticks",
    at: [20, "For", -0.3],
    tone: "roof",
    cam: [
      [0, 0.3, 0.52, 1.7],
      [1, 0.62, 0.3, 1.7],
    ],
  },
  {
    art: "21-notches",
    at: [20, "then", -0.3],
    tone: "roof",
    cam: [
      [0, 0.7, 0.6, 1.6],
      [1, 0.58, 0.36, 2],
    ],
  },
  {
    art: "22-sticks",
    at: [20, "Joseph,", -0.5],
    tone: "roof",
    cam: [
      [0, 0.7, 0.42, 1.7],
      [1, 0.35, 0.65, 1.7],
    ],
  },
  // One in thine hand.
  {
    art: "23-joined",
    at: [21],
    tone: "roof",
    cam: [
      [0, 0.55, 0.65, 1],
      [1, 0.55, 0.42, 1.4],
    ],
  },
  {
    art: "24-shown",
    at: [22],
    tone: "roof",
    cam: [
      [0, 0.5, 0.62, 1.2],
      [1, 0.52, 0.42, 1.5],
    ],
  },
  {
    art: "24-shown",
    at: [23],
    tone: "roof",
    cam: [
      [0, 0.52, 0.3, 2.1],
      [1, 0.5, 0.45, 1.4],
    ],
  },
  {
    art: "22-sticks",
    at: [23, "Behold,", -0.3],
    tone: "roof",
    cam: [
      [0, 0.35, 0.65, 1.8],
      [1, 0.7, 0.4, 1.8],
    ],
  },
  {
    art: "22-sticks",
    at: [23, "put", -0.3],
    tone: "roof",
    cam: [
      [0, 0.65, 0.35, 1.6],
      [1, 0.5, 0.45, 1.1],
    ],
  },
  {
    art: "23-joined",
    at: [23, "make", -0.3],
    tone: "roof",
    cam: [
      [0, 0.55, 0.45, 1.6],
      [1, 0.55, 0.3, 1.9],
    ],
  },
  // One in mine hand.
  {
    art: "25-one",
    at: [23, "they", -0.3],
    tone: "land",
    cam: [
      [0, 0.5, 0.6, 1.1],
      [1, 0.5, 0.35, 1.5],
    ],
    rays: [0.51, 0.13, 0.045, 1],
  },
  {
    art: "24-shown",
    at: [24],
    tone: "roof",
    cam: [
      [0, 0.3, 0.65, 1.6],
      [1, 0.68, 0.6, 1.6],
    ],
  },
  // Gathered on every side, into their own land.
  {
    art: "16-exiles",
    at: [25],
    tone: "exile",
    cam: [
      [0, 0.6, 0.45, 1.4],
      [1, 0.4, 0.6, 1.2],
    ],
    told: true,
  },
  {
    art: "26-gather",
    at: [25, "gather", -0.4],
    tone: "road",
    cam: [
      [0, 0.5, 0.62, 1.4],
      [1, 0.5, 0.42, 1],
    ],
    told: true,
  },
  {
    art: "18-road",
    at: [25, "bring", -0.3],
    tone: "road",
    cam: [
      [0, 0.55, 0.45, 1.6],
      [1, 0.75, 0.22, 1.9],
    ],
    told: true,
  },
  // One nation upon the mountains of Israel.
  {
    art: "27-mountains",
    at: [26],
    tone: "land",
    cam: [
      [0, 0.5, 0.6, 1.2],
      [1, 0.62, 0.4, 1.4],
    ],
    told: true,
  },
  {
    art: "27-mountains",
    at: [26, "king", -0.4],
    tone: "land",
    cam: [
      [0, 0.68, 0.32, 1.8],
      [1, 0.68, 0.26, 2.3],
    ],
    told: true,
  },
  {
    art: "25-one",
    at: [26, "they", -0.3],
    tone: "land",
    cam: [
      [0, 0.5, 0.32, 1.6],
      [1, 0.5, 0.55, 1.1],
    ],
    rays: [0.51, 0.13, 0.045, 1],
  },
  // No more idols: he will save and cleanse them.
  {
    art: "28-highplace",
    at: [27],
    tone: "ruin",
    cam: [
      [0, 0.35, 0.62, 1.4],
      [1, 0.6, 0.45, 1.4],
    ],
    told: true,
  },
  {
    art: "28-highplace",
    at: [27, "nor", -0.3],
    tone: "ruin",
    cam: [
      [0, 0.6, 0.4, 1.7],
      [1, 0.45, 0.35, 1.2],
    ],
    told: true,
  },
  {
    art: "26-gather",
    at: [27, "but", -0.3],
    tone: "road",
    cam: [
      [0, 0.25, 0.62, 1.7],
      [1, 0.6, 0.5, 1.5],
    ],
    told: true,
  },
  {
    art: "29-stream",
    at: [27, "cleanse", -0.5],
    tone: "land",
    cam: [
      [0, 0.4, 0.5, 1.2],
      [1, 0.58, 0.62, 1.4],
    ],
    told: true,
  },
  {
    art: "29-stream",
    at: [27, "so", -0.3],
    tone: "land",
    cam: [
      [0, 0.5, 0.68, 1.8],
      [1, 0.5, 0.45, 1.2],
    ],
    told: true,
  },
  // One shepherd.
  {
    art: "30-flock",
    at: [28],
    tone: "land",
    cam: [
      [0, 0.42, 0.62, 1.2],
      [1, 0.78, 0.38, 1.5],
    ],
    told: true,
  },
  {
    art: "30-flock",
    at: [28, "they", -0.3],
    tone: "land",
    cam: [
      [0, 0.82, 0.32, 2.2],
      [1, 0.7, 0.42, 1.5],
    ],
    told: true,
  },
  // They, and their children, and their children's children.
  {
    art: "31-dwell",
    at: [29],
    tone: "evening",
    cam: [
      [0, 0.62, 0.35, 1.4],
      [1, 0.5, 0.5, 1.1],
    ],
    told: true,
  },
  {
    art: "31-dwell",
    at: [29, "even", -0.3],
    tone: "evening",
    cam: [
      [0, 0.42, 0.6, 1.7],
      [1, 0.64, 0.45, 1.7],
    ],
    told: true,
  },
  {
    art: "27-mountains",
    at: [29, "David", -0.6],
    tone: "evening",
    cam: [
      [0, 0.6, 0.68, 1.6],
      [1, 0.66, 0.32, 1.6],
    ],
    told: true,
  },
  // A covenant of peace, and his sanctuary in the midst of them.
  {
    art: "19-land",
    at: [30],
    tone: "land",
    cam: [
      [0, 0.7, 0.4, 1.4],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
    spots: [[WIND, 0.68, 0.15, 0.6, 0.15, 0.01, 1.3]],
  },
  {
    art: "31-dwell",
    at: [30, "place", -0.3],
    tone: "evening",
    cam: [
      [0, 0.75, 0.25, 1.9],
      [1, 0.7, 0.32, 1.4],
    ],
    told: true,
  },
  {
    art: "32-court",
    at: [30, "set", -0.4],
    tone: "glory",
    cam: [
      [0, 0.5, 0.62, 1.6],
      [1, 0.52, 0.42, 1],
    ],
    told: true,
    rays: [0.53, 0.13, 0.045, 1],
  },
  {
    art: "33-people",
    at: [31],
    tone: "glory",
    cam: [
      [0, 0.5, 0.68, 1.4],
      [1, 0.5, 0.42, 1.05],
    ],
    told: true,
    rays: [0.53, 0.13, 0.045, 1],
  },
  // The nations shall know.
  {
    art: "34-nations",
    at: [32],
    tone: "road",
    cam: [
      [0, 0.35, 0.72, 1.6],
      [1, 0.58, 0.45, 1.2],
    ],
    told: true,
    rays: [0.64, 0.31, 0.08, 1],
  },
  {
    art: "32-court",
    at: [32, "when", -0.3],
    tone: "glory",
    cam: [
      [0, 0.53, 0.2, 1.6],
      [1, 0.52, 0.55, 1.3],
    ],
    told: true,
    rays: [0.53, 0.13, 0.045, 1],
  },
  {
    art: "32-court",
    at: [32, null, 2.5],
    tone: "glory",
    cam: [
      [0, 0.52, 0.55, 1.3],
      [1, 0.5, 0.45, 1],
    ],
    rays: [0.53, 0.13, 0.045, 1],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 2,
  2: 2.6,
  3: 0.9,
  4: 1.6,
  5: 2.2,
  6: 0.9,
  7: 1.4,
  8: 1.2,
  9: 2.8,
  10: 2.2,
  11: 2.6,
  12: 0.9,
  13: 2.6,
  14: 3,
  15: 0.9,
  16: 1.6,
  17: 1.4,
  18: 1.6,
  19: 3.2,
  20: 1,
  21: 1.4,
  22: 1.6,
  23: 1.4,
  24: 1.4,
  25: 2,
  26: 1.6,
  27: 1.8,
  28: 1.8,
  29: 1.6,
  30: 2,
  31: 1.6,
  32: 2,
};

const AFTER = 13;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The wind over the dry valley, and at last over the graves.
  dry: [
    [0, 0.45],
    [5, 0.45],
    [[0], 0.25],
    [[9, "noise,", -0.4], 0.25],
    [[9, "noise,", 0.3], 0.1],
    [[11], 0.12],
    [[12, "Come", -0.4], 0.12],
    [[12, "Come", 0.5], 0.35],
    [[12, "breathe", -0.3], 0.35],
    [[12, "breathe", 0.4], 0.15],
    [[13, "breath", -0.4], 0.2],
    [[13, "breath", 0.4], 0.45],
    [[13, "exceeding", 0], 0.3],
    [[14, null, 0.3], 0.2],
    [[15, "behold,", -0.3], 0.2],
    [[15, "behold,", 0.5], 0],
    [[16, "Behold,", -0.3], 0],
    [[16, "Behold,", 0.4], 0.3],
    [[16, "bring", -0.3], 0.3],
    [[16, "bring", 0.5], 0],
    [[17], 0.2],
    [[18, "place", -0.4], 0.25],
    [[18, "place", 0.4], 0],
  ],
  // The shaking, and the dead with no breath in them; the far land; the idols.
  unease: [
    [[9, "noise,", -0.4], 0],
    [[9, "noise,", 0.2], 0.3],
    [[10], 0.2],
    [[10, "but", -0.3], 0.2],
    [[10, "but", 0.5], 0.3],
    [[11], 0.15],
    [[12, "say", -0.3], 0.15],
    [[12, "say", 0.5], 0.25],
    [[12, "Come", -0.4], 0.25],
    [[12, "Come", 0.5], 0],
    [[15, "behold,", -0.3], 0],
    [[15, "behold,", 0.5], 0.25],
    [[16, "Behold,", 0.4], 0.2],
    [[16, "bring", -0.3], 0.2],
    [[16, "bring", 0.5], 0],
    [[26, null, 0.4], 0],
    [[27], 0.25],
    [[27, "but", -0.3], 0.25],
    [[27, "but", 0.5], 0],
  ],
  // The river of the far land, and the stream they are cleansed in.
  river: [
    [[15, "behold,", -0.3], 0],
    [[15, "behold,", 0.5], 0.3],
    [[16, "Behold,", -0.3], 0.3],
    [[16, "Behold,", 0.4], 0],
    [[18, null, 0.5], 0],
    [[19], 0.3],
    [[20, "take", -0.3], 0.3],
    [[20, "take", 0.5], 0.12],
    [[23, "they", -0.3], 0.12],
    [[23, "they", 0.4], 0],
    [[24], 0.12],
    [[25], 0.3],
    [[25, "gather", -0.4], 0.3],
    [[25, "gather", 0.5], 0],
    [[27, "cleanse", -0.5], 0],
    [[27, "cleanse", 0.3], 0.35],
    [[27, null, 0.3], 0.35],
    [[28], 0],
  ],
  // The way home.
  road: [
    [[16, "bring", -0.3], 0],
    [[16, "bring", 0.4], 0.3],
    [[16, null, 0.3], 0.3],
    [[17], 0],
    [[25, "gather", -0.4], 0],
    [[25, "gather", 0.4], 0.3],
    [[25, null, 0.3], 0.3],
    [[26], 0],
    [[27, "but", -0.3], 0],
    [[27, "but", 0.4], 0.25],
    [[27, "cleanse", -0.5], 0.25],
    [[27, "cleanse", 0.3], 0],
  ],
  // Their own land.
  green: [
    [[18, "place", -0.4], 0],
    [[18, "place", 0.4], 0.3],
    [[18, null, 0.4], 0.3],
    [[19], 0],
    [[23, "they", -0.3], 0],
    [[23, "they", 0.4], 0.25],
    [[23, null, 0.3], 0.25],
    [[24], 0],
    [[25, null, 0.3], 0],
    [[26], 0.3],
    [[26, null, 0.3], 0.3],
    [[27], 0],
    [[27, "cleanse", -0.5], 0],
    [[27, "cleanse", 0.3], 0.2],
    [[28], 0.25],
    [[29], 0.15],
    [[30], 0.3],
    [[30, "place", -0.3], 0.3],
    [[30, "place", 0.4], 0.15],
    [[31, null, 0.3], 0.15],
    [[32], 0.1],
    [[32, "when", -0.3], 0.1],
    [[32, "when", 0.4], 0.2],
    [[32, null, 10], 0.2],
  ],
  fold: [
    [[27, null, 0.3], 0],
    [[28], 0.3],
    [[28, null, 0.3], 0.3],
    [[29], 0],
  ],
  // The village at evening.
  dusk: [
    [[28, null, 0.3], 0],
    [[29], 0.3],
    [[29, "David", -0.6], 0.3],
    [[29, "David", 0.3], 0],
    [[30, "place", -0.3], 0],
    [[30, "place", 0.4], 0.25],
    [[30, "set", -0.4], 0.25],
    [[30, "set", 0.4], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["gust", [0, "carried", -0.4], 0.4, 0],
  ["steps", [1], 0.25, 0],
  ["light", [3], 0.3, 0],
  ["lyre-dark", [3, "can", -0.2], 0.25, 0],
  ["light", [6], 0.2, 0],
  ["breath", [7, "breath", -0.3], 0.3, 0],
  ["breath", [8, "put", -0.3], 0.3, 0],
  ["thunder-far", [9, "noise,", -0.3], 0.4, 0],
  ["thunder", [9, "shaking,", -0.3], 0.35, 0],
  ["knock", [9, "bones", 0.2], 0.3, -0.3],
  ["knock", [9, "his", -0.2], 0.3, 0.3],
  ["lyre-dark", [10, "but", -0.3], 0.3, 0],
  ["light", [12], 0.25, 0],
  ["gust", [12, "Come", -0.3], 0.45, 0],
  ["breath", [12, "breathe", -0.3], 0.3, 0],
  ["gust", [13, "breath", -0.4], 0.5, 0],
  ["breath", [13, "lived,", -0.3], 0.35, 0],
  ["rise", [13, "stood", -0.3], 0.35, 0],
  ["crowd", [13, "exceeding", -0.2], 0.3, 0],
  ["lyre-dark", [15, "behold,", -0.3], 0.3, 0],
  ["gust", [16, "Behold,", -0.3], 0.3, 0],
  ["steps", [16, "bring", -0.2], 0.25, 0],
  ["breath", [18], 0.3, 0],
  ["lyre-day", [18, "place", -0.4], 0.35, 0],
  ["light", [19], 0.3, 0],
  ["knock", [20, "write", -0.1], 0.2, 0.2],
  ["knock", [20, "Joseph,", -0.3], 0.2, -0.2],
  ["pluck", [21], 0.3, 0],
  ["crowd", [22], 0.25, 0],
  ["pluck", [23, "make", -0.2], 0.3, 0],
  ["light", [23, "they", -0.3], 0.3, 0],
  ["crowd", [24], 0.2, 0],
  ["steps", [25, "gather", -0.3], 0.25, 0],
  ["lyre-day", [26], 0.3, 0],
  ["lyre-dark", [27], 0.25, 0],
  ["splash", [27, "cleanse", -0.3], 0.25, 0],
  ["herd", [28], 0.25, 0],
  ["pipe", [28, "one", -0.3], 0.3, 0.2],
  ["lyre-day", [29], 0.3, 0],
  ["choir", [30, "set", -0.4], 0.3, 0],
  ["light", [31], 0.3, 0],
  ["choir", [32, "when", -0.3], 0.25, 0],
  ["lyre-end", [32, null, 0.8], 0.9, 0],
];

export const EZEKIEL_37: Story = {
  folder: "ezekiel-37",
  cover: "12-fourwinds",
  lines,
  tones: TONES,
  god: TONES.word,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
