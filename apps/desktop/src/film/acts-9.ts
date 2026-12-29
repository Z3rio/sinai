// Acts 9 in pictures and sounds, on the words of the King James Version: Saul on the road to
// Damascus, the basket down the wall, and Peter with Aeneas and with Tabitha. The light from heaven
// is only light: no one is drawn in it, and he who speaks in it is not shown. Saul's blindness is
// darkness and a hand to be led by, the plots against him are gates, shadows and torches, and no one
// lifts a weapon. Tabitha is seen at her work, and then upright: between them only what she sewed.

import lines from "./acts-9.json";
import { type At, BURN, type Scene, type Single, type Story, SWELL, WIND } from "./film";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels and Acts. The second colour is the light that shone
// on the road, and it comes again wherever he who spoke in it speaks or makes whole. The torches of
// those who hunt have no colour. In drawings from Acts 2 it is that chapter's fire.
const LIGHT = oklch(0.89, 0.155, 93);
const FIRE = oklch(0.75, 0.185, 52);

const TONES = {
  // Jerusalem, and the threats.
  hunt: { paper: oklch(0.78, 0.045, 48), ink: oklch(0.13, 0.055, 285), ember: LIGHT, dusk: 0.42 },
  hidden: { paper: oklch(0.76, 0.035, 60), ink: oklch(0.12, 0.05, 280), ember: LIGHT, dusk: 0.44 },
  stone: { paper: oklch(0.86, 0.04, 72), ink: oklch(0.17, 0.055, 274), ember: LIGHT, dusk: 0.25 },
  // The road, and the light on it.
  noon: { paper: oklch(0.95, 0.065, 84), ink: oklch(0.26, 0.08, 266), ember: LIGHT, dusk: 0 },
  light: { paper: oklch(0.86, 0.045, 268), ink: oklch(0.17, 0.075, 274), ember: LIGHT, dusk: 0.16 },
  field: { paper: oklch(0.93, 0.06, 92), ink: oklch(0.25, 0.07, 262), ember: LIGHT, dusk: 0.03 },
  black: { paper: oklch(0.62, 0.03, 268), ink: oklch(0.09, 0.035, 278), ember: LIGHT, dusk: 0.55 },
  // The rooms of Damascus.
  blind: { paper: oklch(0.77, 0.035, 262), ink: oklch(0.12, 0.045, 276), ember: LIGHT, dusk: 0.38 },
  vision: { paper: oklch(0.8, 0.05, 280), ink: oklch(0.14, 0.065, 280), ember: LIGHT, dusk: 0.3 },
  dawn: { paper: oklch(0.93, 0.065, 62), ink: oklch(0.22, 0.08, 274), ember: LIGHT, dusk: 0.06 },
  sight: { paper: oklch(0.96, 0.05, 160), ink: oklch(0.2, 0.075, 264), ember: LIGHT, dusk: 0 },
  morning: { paper: oklch(0.96, 0.055, 92), ink: oklch(0.26, 0.075, 260), ember: LIGHT, dusk: 0 },
  water: { paper: oklch(0.95, 0.045, 190), ink: oklch(0.26, 0.08, 252), ember: LIGHT, dusk: 0 },
  vine: { paper: oklch(0.9, 0.075, 95), ink: oklch(0.21, 0.07, 262), ember: LIGHT, dusk: 0.12 },
  hall: { paper: oklch(0.91, 0.05, 78), ink: oklch(0.2, 0.065, 270), ember: LIGHT, dusk: 0.12 },
  // The plot, the gates and the wall.
  plot: { paper: oklch(0.74, 0.055, 42), ink: oklch(0.11, 0.05, 288), ember: LIGHT, dusk: 0.46 },
  night: { paper: oklch(0.78, 0.045, 258), ink: oklch(0.13, 0.055, 268), ember: LIGHT, dusk: 0.42 },
  daybreak: { paper: oklch(0.87, 0.055, 40), ink: oklch(0.18, 0.07, 278), ember: LIGHT, dusk: 0.2 },
  // Jerusalem again, the harbour, and the churches at rest.
  day: { paper: oklch(0.96, 0.05, 90), ink: oklch(0.26, 0.075, 262), ember: LIGHT, dusk: 0 },
  sea: { paper: oklch(0.94, 0.045, 215), ink: oklch(0.27, 0.085, 256), ember: LIGHT, dusk: 0 },
  storm: { paper: oklch(0.84, 0.04, 225), ink: oklch(0.16, 0.06, 262), ember: LIGHT, dusk: 0.3 },
  evening: { paper: oklch(0.88, 0.08, 58), ink: oklch(0.19, 0.075, 274), ember: FIRE, dusk: 0.22 },
  fire: { paper: oklch(0.88, 0.085, 62), ink: oklch(0.15, 0.06, 278), ember: FIRE, dusk: 0.3 },
  // Peter in the plain of Sharon, and at Joppa.
  green: { paper: oklch(0.95, 0.065, 115), ink: oklch(0.26, 0.07, 250), ember: LIGHT, dusk: 0 },
  dim: { paper: oklch(0.83, 0.045, 85), ink: oklch(0.16, 0.055, 268), ember: LIGHT, dusk: 0.3 },
  whole: { paper: oklch(0.87, 0.05, 250), ink: oklch(0.17, 0.07, 268), ember: LIGHT, dusk: 0.14 },
  grey: { paper: oklch(0.82, 0.025, 240), ink: oklch(0.17, 0.05, 264), ember: LIGHT, dusk: 0.32 },
  dusk: { paper: oklch(0.8, 0.055, 330), ink: oklch(0.16, 0.065, 280), ember: LIGHT, dusk: 0.34 },
  goodnight: {
    paper: oklch(0.89, 0.085, 58),
    ink: oklch(0.2, 0.08, 270),
    ember: LIGHT,
    dusk: 0.16,
  },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Breathing out threatenings: a shadow over shut doors.
  {
    art: "01-shadow",
    at: 0,
    tone: "hunt",
    cam: [
      [0, 0.55, 0.5, 1.05],
      [1, 0.62, 0.42, 1.5],
    ],
  },
  {
    art: "03-ofthisway",
    at: [0, "disciples", -0.4],
    tone: "hidden",
    cam: [
      [0, 0.5, 0.514, 1.1],
      [1, 0.5, 0.543, 1.35],
    ],
  },
  // Unto the high priest.
  {
    art: "john-11/48-caiaphas",
    at: [0, "went", -0.3],
    tone: "stone",
    cam: [
      [0, 0.5, 0.566, 1.05],
      [1, 0.5, 0.598, 1.3],
    ],
    spots: [
      [BURN, 0.327, 0.29, 0.02, 0.05, 0.03, 1.3],
      [BURN, 0.4, 0.335, 0.02, 0.04, 0.03, 1.3],
    ],
  },
  // Letters to Damascus.
  {
    art: "02-letters",
    at: [1],
    tone: "stone",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.42, 0.4, 1.5],
    ],
  },
  // Any of this way, whether men or women.
  {
    art: "03-ofthisway",
    at: [1, "found", -0.7],
    tone: "hidden",
    cam: [
      [0, 0.35, 0.555, 1.5],
      [1, 0.6, 0.555, 1.5],
    ],
  },
  // Bound unto Jerusalem.
  {
    art: "04-ropes",
    at: [1, "bring", -0.4],
    tone: "stone",
    cam: [
      [0, 0.4, 0.42, 1.1],
      [1, 0.68, 0.42, 1.5],
    ],
  },
  {
    art: "05-journey",
    at: [2],
    tone: "noon",
    cam: [
      [0, 0.5, 0.476, 1.05],
      [1, 0.5, 0.513, 1.35],
    ],
  },
  // A light from heaven.
  {
    art: "06-light",
    at: [2, "suddenly", -0.4],
    tone: "light",
    cam: [
      [0, 0.5, 0.491, 1.02],
      [1, 0.5, 0.528, 1.3],
    ],
  },
  {
    art: "07-fell",
    at: [3],
    tone: "light",
    cam: [
      [0, 0.3, 0.5, 1.02],
      [1, 0.34, 0.56, 1.12],
    ],
  },
  // A voice, and no one to be seen.
  {
    art: "08-voice",
    at: [4],
    tone: "light",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.5, 0.42, 1.3],
    ],
  },
  // Who art thou, Lord?
  {
    art: "09-who",
    at: [5],
    tone: "light",
    cam: [
      [0, 0.5, 0.578, 1],
      [1, 0.5, 0.56, 1.08],
    ],
    spots: [[WIND, 0.5, 0.55, 0.4, 0.5, 0.008, 1]],
  },
  // I am Jesus: the open tomb.
  {
    art: "luke-24/05-risen",
    at: [7],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.47, 0.46, 1.35],
    ],
  },
  // Hard to kick against the pricks: the ox and the goad.
  {
    art: "10-pricks",
    at: [8, "it", -0.4],
    tone: "field",
    cam: [
      [0, 0.5, 0.48, 1.02],
      [1, 0.5, 0.47, 1.12],
    ],
  },
  // Trembling and astonished.
  {
    art: "11-hands",
    at: [9],
    tone: "light",
    cam: [
      [0, 0.33, 0.42, 1],
      [1, 0.36, 0.42, 1.2],
    ],
  },
  {
    art: "08-voice",
    at: [11],
    tone: "light",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.42, 1.15],
    ],
  },
  // Arise, and go into the city.
  {
    art: "12-intocity",
    at: [12],
    tone: "light",
    cam: [
      [0, 0.5, 0.55, 1.05],
      [1, 0.5, 0.38, 1.6],
    ],
  },
  // Hearing a voice, but seeing no man.
  {
    art: "13-speechless",
    at: [13],
    tone: "noon",
    cam: [
      [0, 0.5, 0.486, 1.05],
      [1, 0.45, 0.523, 1.35],
    ],
  },
  {
    art: "09-who",
    at: [14],
    tone: "light",
    cam: [
      [0, 0.5, 0.56, 1.08],
      [1, 0.5, 0.46, 1.35],
    ],
    spots: [[WIND, 0.5, 0.55, 0.4, 0.5, 0.008, 1]],
  },
  // He saw no man.
  {
    art: "14-sawnoman",
    at: [14, "when", -0.3],
    tone: "black",
    cam: [
      [0, 0.3, 0.44, 1.02],
      [1, 0.34, 0.4, 1.2],
    ],
  },
  // They led him by the hand.
  {
    art: "15-led",
    at: [14, "led", -0.5],
    tone: "stone",
    cam: [
      [0, 0.5, 0.596, 1.05],
      [1, 0.5, 0.622, 1.25],
    ],
  },
  // Three days without sight.
  {
    art: "16-threedays",
    at: [15],
    tone: "blind",
    cam: [
      [0, 0.5, 0.461, 1.02],
      [1, 0.5, 0.503, 1.35],
    ],
  },
  {
    art: "17-untouched",
    at: [15, "neither", -0.5],
    tone: "blind",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.5, 0.42, 1.35],
    ],
  },
  // A certain disciple, named Ananias.
  {
    art: "19-ananias",
    at: [16],
    tone: "night",
    cam: [
      [0, 0.5, 0.566, 1.05],
      [1, 0.48, 0.58, 1.15],
    ],
  },
  {
    art: "20-vision",
    at: [16, "said", -0.5],
    tone: "vision",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.5, 0.55, 1.1],
    ],
  },
  // Behold, I am here, Lord.
  {
    art: "20-vision",
    at: [18],
    tone: "vision",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.42, 1.3],
    ],
  },
  // The street which is called Straight.
  {
    art: "21-straight",
    at: [21],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.5, 0.5, 1.7],
    ],
  },
  {
    art: "22-judas",
    at: [21, "enquire", -0.4],
    tone: "dawn",
    cam: [
      [0, 0.45, 0.48, 1.1],
      [1, 0.55, 0.5, 1.6],
    ],
  },
  // Behold, he prayeth.
  {
    art: "23-prayeth",
    at: [21, "behold,", -0.4],
    tone: "blind",
    cam: [
      [0, 0.5, 0.588, 1],
      [1, 0.5, 0.601, 1.08],
    ],
  },
  // What Saul has seen in the dark.
  {
    art: "24-coming",
    at: [22],
    tone: "vision",
    cam: [
      [0, 0.5, 0.47, 1.02],
      [1, 0.5, 0.44, 1.3],
    ],
  },
  {
    art: "20-vision",
    at: [23],
    tone: "vision",
    cam: [
      [0, 0.5, 0.55, 1.1],
      [1, 0.5, 0.5, 1.02],
    ],
  },
  // How much evil he hath done.
  {
    art: "01-shadow",
    at: [24, "heard", -0.4],
    tone: "hunt",
    cam: [
      [0, 0.62, 0.45, 1.4],
      [1, 0.62, 0.4, 1.9],
    ],
  },
  {
    art: "25-emptyhouse",
    at: [24, "evil", -0.5],
    tone: "stone",
    cam: [
      [0, 0.5, 0.45, 1.1],
      [1, 0.55, 0.45, 1.4],
    ],
  },
  {
    art: "02-letters",
    at: [25],
    tone: "stone",
    cam: [
      [0, 0.35, 0.4, 1.7],
      [1, 0.45, 0.4, 1.3],
    ],
  },
  {
    art: "04-ropes",
    at: [25, "bind", -0.4],
    tone: "stone",
    cam: [
      [0, 0.72, 0.42, 1.6],
      [1, 0.76, 0.42, 1.9],
    ],
  },
  // Go thy way.
  {
    art: "20-vision",
    at: [26],
    tone: "vision",
    cam: [
      [0, 0.5, 0.45, 1.3],
      [1, 0.5, 0.42, 1.6],
    ],
  },
  // A chosen vessel.
  {
    art: "26-vessel",
    at: [27, "chosen", -0.5],
    tone: "vision",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.5, 0.36, 1.6],
    ],
  },
  // Before the Gentiles, and kings, and the children of Israel.
  {
    art: "acts-2/18-rome",
    at: [27, "bear", -0.3],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.44, 0.57, 1.5],
    ],
  },
  {
    art: "matthew-14/01-heard",
    at: [27, "kings,", -0.8],
    tone: "stone",
    cam: [
      [0, 0.49, 0.647, 1.2],
      [1, 0.49, 0.667, 1.4],
    ],
  },
  {
    art: "33-synagogue",
    at: [27, "children", -0.2],
    tone: "hall",
    cam: [
      [0, 0.5, 0.45, 1.2],
      [1, 0.5, 0.38, 1.6],
    ],
  },
  // How great things he must suffer.
  {
    art: "jonah-1/06-tempest",
    at: [28],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.72, 0.45, 1.7],
    ],
    spots: [[WIND, 0.5, 0.5, 1, 1, 0.014, 1.4]],
  },
  {
    art: "27-wentin",
    at: [29],
    tone: "dawn",
    cam: [
      [0, 0.52, 0.496, 1.05],
      [1, 0.5, 0.528, 1.3],
    ],
  },
  // Brother Saul.
  {
    art: "28-handson",
    at: [29, "entered", -0.3],
    tone: "blind",
    cam: [
      [0, 0.46, 0.5, 1.02],
      [1, 0.45, 0.45, 1.2],
    ],
  },
  // In the way as thou camest.
  {
    art: "06-light",
    at: [30, "appeared", -0.6],
    tone: "light",
    cam: [
      [0, 0.5, 0.545, 1.5],
      [1, 0.5, 0.496, 1.05],
    ],
  },
  {
    art: "28-handson",
    at: [30, "hath", -0.4],
    tone: "blind",
    cam: [
      [0, 0.44, 0.4, 1.6],
      [1, 0.42, 0.36, 1.9],
    ],
  },
  // Filled with the Holy Ghost.
  {
    art: "29-filled",
    at: [30, "filled", -0.6],
    tone: "vision",
    cam: [
      [0, 0.5, 0.53, 1.02],
      [1, 0.54, 0.5, 1.15],
    ],
  },
  // What he sees first.
  {
    art: "30-sight",
    at: [31],
    tone: "sight",
    cam: [
      [0, 0.45, 0.45, 1.05],
      [1, 0.38, 0.45, 1.3],
    ],
  },
  // And was baptized.
  {
    art: "31-baptized",
    at: [31, "arose,", -0.4],
    tone: "water",
    cam: [
      [0, 0.5, 0.436, 1.05],
      [1, 0.48, 0.473, 1.35],
    ],
    spots: [[SWELL, 0.5, 0.68, 0.8, 0.2, 0.012, 1]],
  },
  // The same stool, and the bread broken.
  {
    art: "18-meat",
    at: [32],
    tone: "morning",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.5, 0.42, 1.45],
    ],
  },
  {
    art: "32-withthem",
    at: [32, "Then", -0.4],
    tone: "vine",
    cam: [
      [0, 0.5, 0.631, 1.02],
      [1, 0.48, 0.646, 1.12],
    ],
  },
  // Straightway he preached Christ.
  {
    art: "33-synagogue",
    at: [33],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.5, 0.42, 1.35],
    ],
  },
  {
    art: "34-amazed",
    at: [34],
    tone: "hall",
    cam: [
      [0, 0.5, 0.571, 1.02],
      [1, 0.5, 0.597, 1.2],
    ],
  },
  // Is not this he?
  {
    art: "01-shadow",
    at: [35, "destroyed", -0.4],
    tone: "hunt",
    cam: [
      [0, 0.55, 0.42, 1.2],
      [1, 0.62, 0.45, 1.6],
    ],
  },
  {
    art: "04-ropes",
    at: [35, "bring", -0.6],
    tone: "stone",
    cam: [
      [0, 0.3, 0.38, 1.4],
      [1, 0.65, 0.42, 1.3],
    ],
  },
  {
    art: "33-synagogue",
    at: [36],
    tone: "hall",
    cam: [
      [0, 0.5, 0.36, 1.7],
      [1, 0.5, 0.42, 1.3],
    ],
  },
  {
    art: "34-amazed",
    at: [36, "confounded", -0.4],
    tone: "hall",
    cam: [
      [0, 0.4, 0.597, 1.2],
      [1, 0.6, 0.597, 1.2],
    ],
  },
  // Proving that this is very Christ.
  {
    art: "luke-24/44-scrolls",
    at: [36, "proving", -0.5],
    tone: "hall",
    cam: [
      [0, 0.45, 0.4, 1.15],
      [1, 0.5, 0.42, 1.5],
    ],
    spots: [[BURN, 0.573, 0.07, 0.025, 0.08, 0.03, 1.3]],
  },
  // They took counsel.
  {
    art: "35-counsel",
    at: [37],
    tone: "plot",
    cam: [
      [0, 0.5, 0.591, 1.02],
      [1, 0.5, 0.61, 1.15],
    ],
  },
  // Their laying await was known.
  {
    art: "36-known",
    at: [38],
    tone: "night",
    cam: [
      [0, 0.5, 0.56, 1.02],
      [1, 0.5, 0.5, 1.2],
    ],
  },
  // They watched the gates day and night.
  {
    art: "38-gatesday",
    at: [38, "watched", -0.9],
    tone: "stone",
    cam: [
      [0, 0.5, 0.571, 1.02],
      [1, 0.5, 0.621, 1.45],
    ],
  },
  {
    art: "37-gates",
    at: [38, "night", 0],
    tone: "plot",
    cam: [
      [0, 0.5, 0.598, 1],
      [1, 0.5, 0.643, 1.35],
    ],
    spots: [
      [BURN, 0.28, 0.51, 0.03, 0.08, 0.04, 1.4],
      [BURN, 0.504, 0.495, 0.03, 0.08, 0.04, 1.3],
      [BURN, 0.713, 0.51, 0.03, 0.08, 0.04, 1.5],
    ],
  },
  {
    art: "40-rope",
    at: [39],
    tone: "night",
    cam: [
      [0, 0.3, 0.568, 1],
      [1, 0.42, 0.581, 1.08],
    ],
  },
  // Down by the wall in a basket.
  {
    art: "39-basket",
    at: [39, "let", -0.4],
    tone: "night",
    cam: [
      [0, 0.5, 0.4, 1.35],
      [1, 0.5, 0.62, 1.25],
    ],
  },
  {
    art: "41-away",
    at: [39, null, 0.6],
    tone: "daybreak",
    cam: [
      [0, 0.5, 0.465, 1.5],
      [1, 0.5, 0.416, 1.05],
    ],
  },
  {
    art: "42-knocks",
    at: [40, "assayed", -0.4],
    tone: "day",
    cam: [
      [0, 0.45, 0.578, 1],
      [1, 0.42, 0.596, 1.12],
    ],
  },
  // All afraid of him.
  {
    art: "03-ofthisway",
    at: [40, "afraid", -0.5],
    tone: "hidden",
    cam: [
      [0, 0.5, 0.547, 1.4],
      [1, 0.5, 0.52, 1.15],
    ],
  },
  // But Barnabas took him.
  {
    art: "43-barnabas",
    at: [41],
    tone: "evening",
    cam: [
      [0, 0.48, 0.53, 1],
      [1, 0.48, 0.47, 1.15],
    ],
  },
  {
    art: "44-apostles",
    at: [41, "apostles,", -0.7],
    tone: "evening",
    cam: [
      [0, 0.5, 0.456, 1.05],
      [1, 0.5, 0.505, 1.5],
    ],
    spots: [
      [BURN, 0.074, 0.295, 0.02, 0.06, 0.03, 1.3],
      [BURN, 0.249, 0.355, 0.015, 0.05, 0.03, 1.2],
      [BURN, 0.925, 0.23, 0.02, 0.06, 0.03, 1.4],
    ],
  },
  {
    art: "06-light",
    at: [41, "seen", -0.5],
    tone: "light",
    cam: [
      [0, 0.5, 0.522, 1.25],
      [1, 0.5, 0.552, 1.6],
    ],
  },
  {
    art: "08-voice",
    at: [41, "spoken", -0.6],
    tone: "light",
    cam: [
      [0, 0.5, 0.35, 1.4],
      [1, 0.5, 0.42, 1.1],
    ],
  },
  {
    art: "33-synagogue",
    at: [41, "preached", -0.5],
    tone: "hall",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.5, 1.05],
    ],
  },
  // Coming in and going out.
  {
    art: "45-inandout",
    at: [42],
    tone: "day",
    cam: [
      [0, 0.5, 0.576, 1.05],
      [1, 0.5, 0.608, 1.3],
    ],
  },
  {
    art: "46-grecians",
    at: [43],
    tone: "day",
    cam: [
      [0, 0.3, 0.541, 1.02],
      [1, 0.62, 0.556, 1.12],
    ],
  },
  // Now the shadow is after him.
  {
    art: "01-shadow",
    at: [43, "went", -0.5],
    tone: "hunt",
    cam: [
      [0, 0.62, 0.4, 1.8],
      [1, 0.58, 0.5, 1.15],
    ],
  },
  {
    art: "47-caesarea",
    at: [44],
    tone: "sea",
    cam: [
      [0, 0.5, 0.486, 1.05],
      [1, 0.48, 0.527, 1.4],
    ],
  },
  // Forth to Tarsus.
  {
    art: "48-tarsus",
    at: [44, "sent", -0.4],
    tone: "sea",
    cam: [
      [0, 0.5, 0.541, 1.02],
      [1, 0.7, 0.567, 1.2],
    ],
    spots: [[SWELL, 0.6, 0.5, 0.9, 0.3, 0.012, 0.9]],
  },
  // Then had the churches rest.
  {
    art: "49-rest",
    at: [45],
    tone: "goodnight",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.65, 0.5, 1.4],
    ],
  },
  {
    art: "acts-2/58-houses",
    at: [45, "edified;", -1.2],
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
    art: "luke-24/46-nations",
    at: [45, "walking", -0.2],
    tone: "green",
    cam: [
      [0, 0.5, 0.47, 1.1],
      [1, 0.5, 0.42, 1.6],
    ],
  },
  // The comfort of the Holy Ghost.
  {
    art: "acts-2/06-sat",
    at: [45, "comfort", -0.5],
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
    art: "john-11/50-gather",
    at: [45, "multiplied.", -0.8],
    tone: "day",
    cam: [
      [0, 0.5, 0.45, 1.05],
      [1, 0.5, 0.48, 1.5],
    ],
  },
  // Peter passed throughout all quarters.
  {
    art: "50-peter",
    at: [46],
    tone: "green",
    cam: [
      [0, 0.5, 0.571, 1.02],
      [1, 0.5, 0.597, 1.2],
    ],
    spots: [
      [WIND, 0.12, 0.4, 0.24, 0.35, 0.014, 1.3],
      [WIND, 0.88, 0.4, 0.24, 0.35, 0.014, 1.2],
    ],
  },
  // Eight years.
  {
    art: "51-aeneas",
    at: [47],
    tone: "dim",
    cam: [
      [0, 0.3, 0.471, 1.02],
      [1, 0.3, 0.49, 1.15],
    ],
  },
  // Jesus Christ maketh thee whole.
  {
    art: "52-makethwhole",
    at: [48],
    tone: "whole",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.52, 0.48, 1.12],
    ],
  },
  {
    art: "53-arose",
    at: [50],
    tone: "whole",
    cam: [
      [0, 0.52, 0.411, 1.02],
      [1, 0.52, 0.43, 1.15],
    ],
  },
  {
    art: "54-saron",
    at: [51],
    tone: "green",
    cam: [
      [0, 0.5, 0.371, 1.02],
      [1, 0.5, 0.413, 1.35],
    ],
  },
  // At Joppa.
  {
    art: "55-joppa",
    at: [52],
    tone: "sea",
    cam: [
      [0, 0.5, 0.45, 1.05],
      [1, 0.4, 0.42, 1.35],
    ],
    spots: [[SWELL, 0.7, 0.62, 0.6, 0.35, 0.014, 1]],
  },
  {
    art: "56-tabitha",
    at: [52, "Tabitha,", -0.6],
    tone: "morning",
    cam: [
      [0, 0.5, 0.628, 1],
      [1, 0.52, 0.646, 1.12],
    ],
  },
  // Full of good works and almsdeeds.
  {
    art: "57-almsdeeds",
    at: [52, "full", -0.5],
    tone: "morning",
    cam: [
      [0, 0.47, 0.618, 1],
      [1, 0.46, 0.631, 1.08],
    ],
  },
  // The needle still in the seam.
  {
    art: "58-needle",
    at: [53],
    tone: "grey",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.45, 0.4, 1.5],
    ],
  },
  // An upper chamber.
  {
    art: "59-stair",
    at: [53, "whom", -0.4],
    tone: "dusk",
    cam: [
      [0, 0.55, 0.526, 1.05],
      [1, 0.58, 0.567, 1.4],
    ],
  },
  {
    art: "55-joppa",
    at: [54],
    tone: "dusk",
    cam: [
      [0, 0.4, 0.4, 1.5],
      [1, 0.55, 0.42, 1.25],
    ],
    spots: [[SWELL, 0.7, 0.62, 0.6, 0.35, 0.014, 1]],
  },
  {
    art: "60-twomen",
    at: [54, "sent", -0.6],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.461, 1.02],
      [1, 0.5, 0.487, 1.2],
    ],
    spots: [[WIND, 0.5, 0.4, 0.5, 0.4, 0.012, 1.8]],
  },
  {
    art: "61-wentwith",
    at: [55],
    tone: "sea",
    cam: [
      [0, 0.48, 0.491, 1.02],
      [1, 0.46, 0.528, 1.3],
    ],
  },
  {
    art: "62-widows",
    at: [55, "brought", -0.4],
    tone: "grey",
    cam: [
      [0, 0.5, 0.476, 1.05],
      [1, 0.5, 0.517, 1.4],
    ],
  },
  // The coats and garments which Dorcas made.
  {
    art: "63-coats",
    at: [55, "shewing", -0.4],
    tone: "grey",
    cam: [
      [0, 0.5, 0.42, 1.05],
      [1, 0.5, 0.42, 1.4],
    ],
    spots: [[WIND, 0.5, 0.4, 0.9, 0.5, 0.012, 0.9]],
  },
  {
    art: "64-putforth",
    at: [56, "But", -0.9],
    tone: "grey",
    cam: [
      [0, 0.4, 0.578, 1],
      [1, 0.4, 0.594, 1.1],
    ],
  },
  // Alone, and the curtain shut.
  {
    art: "65-kneeled",
    at: [56, "kneeled", -0.5],
    tone: "grey",
    cam: [
      [0, 0.48, 0.578, 1],
      [1, 0.48, 0.56, 1.05],
    ],
  },
  // Tabitha, arise.
  {
    art: "66-arise",
    at: [56, "turning", -0.5],
    tone: "whole",
    cam: [
      [0, 0.46, 0.578, 1],
      [1, 0.56, 0.52, 1.15],
    ],
  },
  // She sat up.
  {
    art: "67-satup",
    at: [58],
    tone: "whole",
    cam: [
      [0, 0.42, 0.578, 1],
      [1, 0.43, 0.56, 1.1],
    ],
  },
  // He gave her his hand.
  {
    art: "68-lifted",
    at: [59],
    tone: "whole",
    cam: [
      [0, 0.5, 0.42, 1.05],
      [1, 0.5, 0.42, 1.4],
    ],
  },
  // Alive.
  {
    art: "69-alive",
    at: [59, "called", -0.5],
    tone: "whole",
    cam: [
      [0, 0.5, 0.578, 1],
      [1, 0.66, 0.3, 1.6],
    ],
  },
  // Known throughout all Joppa.
  {
    art: "55-joppa",
    at: [60],
    tone: "morning",
    cam: [
      [0, 0.6, 0.42, 1.4],
      [1, 0.48, 0.45, 1.02],
    ],
    spots: [[SWELL, 0.7, 0.62, 0.6, 0.35, 0.014, 1]],
  },
  // With one Simon a tanner.
  {
    art: "70-tanner",
    at: [61],
    tone: "goodnight",
    cam: [
      [0, 0.5, 0.42, 1.5],
      [1, 0.5, 0.5, 1],
    ],
    spots: [[SWELL, 0.5, 0.47, 1, 0.12, 0.01, 0.8]],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6.2,
  1: 1.6,
  2: 2.6,
  3: 2.2,
  4: 1.4,
  5: 1.6,
  7: 1,
  9: 1.4,
  11: 1.4,
  13: 2,
  14: 1.6,
  15: 1.8,
  16: 2.4,
  17: 0.9,
  18: 0.8,
  20: 0.9,
  21: 0.7,
  22: 0.7,
  23: 1.4,
  24: 0.7,
  25: 0.7,
  26: 1.4,
  28: 1,
  29: 2.4,
  30: 0.8,
  31: 2.4,
  32: 2,
  33: 1.8,
  34: 1.4,
  36: 1.6,
  37: 2.4,
  38: 1.6,
  39: 2.4,
  40: 3.4,
  41: 1.8,
  42: 1.4,
  43: 1.4,
  44: 1.6,
  45: 2.8,
  46: 3,
  47: 1.8,
  48: 1.4,
  49: 0.8,
  50: 1.6,
  51: 1.8,
  52: 3,
  53: 2.6,
  54: 2.2,
  55: 2,
  56: 2.2,
  57: 1.6,
  58: 2.4,
  59: 2,
  60: 2,
  61: 1.8,
};

const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // Shadows, the plot and the shut doors.
  unease: [
    [0, 0.26],
    [[0, null, 0.3], 0.18],
    [[1], 0],
    [[23, null, 0.3], 0],
    [[24], 0.18],
    [[25, null, 0.3], 0.18],
    [[26], 0],
    [[36, null, 0.3], 0],
    [[37], 0.24],
    [[38, null, 0.3], 0.24],
    [[39], 0],
    [[42, null, 0.3], 0],
    [[43], 0.16],
    [[43, null, 0.3], 0.16],
    [[44], 0],
  ],
  // The road.
  dry: [
    [[1, null, 0.3], 0],
    [[2], 0.28],
    [[2, null, 0.3], 0.28],
    [[3], 0],
    [[12, null, 0.3], 0],
    [[13], 0.22],
    [[13, null, 0.3], 0.22],
    [[14], 0],
  ],
  // The rooms of Damascus, and the synagogue.
  hall: [
    [[14, null, 0.3], 0],
    [[15], 0.18],
    [[15, null, 0.3], 0.18],
    [[16], 0],
    [[28, null, 0.3], 0],
    [[29], 0.14],
    [[30, null, 0.3], 0.14],
    [[31], 0],
    [[32, null, 0.3], 0],
    [[33], 0.2],
    [[36, null, 0.3], 0.2],
    [[37], 0],
    [[40, null, 0.3], 0],
    [[41], 0.16],
    [[41, null, 0.3], 0.16],
    [[42], 0],
  ],
  night: [
    [[15, null, 0.3], 0],
    [[16], 0.16],
    [[19, null, 0.3], 0.16],
    [[20], 0],
    [[38, null, 0.3], 0],
    [[39], 0.26],
    [[39, null, 0.3], 0.26],
    [[40], 0],
  ],
  river: [
    [[31, "arose,", -0.8], 0],
    [[31, "arose,", 0], 0.32],
    [[31, null, 0.3], 0.3],
    [[32], 0],
  ],
  garden: [
    [[31, null, 0.3], 0],
    [[32], 0.2],
    [[32, null, 0.3], 0.2],
    [[33], 0],
    [[49, null, 0.3], 0],
    [[50], 0.24],
    [[51, null, 0.3], 0.24],
    [[52], 0],
  ],
  sea: [
    [[27, null, 0.3], 0],
    [[28], 0.3],
    [[28, null, 0.3], 0.3],
    [[29], 0],
    [[43, null, 0.3], 0],
    [[44], 0.26],
    [[44, null, 0.3], 0.26],
    [[45], 0],
    [[51, null, 0.3], 0],
    [[52], 0.16],
    [[53, null, 0.3], 0.16],
    [[54], 0],
    [[54, null, 0.3], 0],
    [[55], 0.14],
    [[58, null, 0.3], 0.14],
    [[59], 0],
    [[60, null, -3], 0],
    [[60, null, 0.3], 0.18],
    [[61, null, 0.5], 0.28],
    [[61, null, 12], 0.28],
  ],
  green: [
    [[45, null, 0.3], 0],
    [[46], 0.28],
    [[46, null, 0.3], 0.28],
    [[47], 0],
  ],
  dusk: [
    [[44, null, 0.3], 0],
    [[45], 0.22],
    [[45, null, 0.3], 0.22],
    [[46], 0],
    [[53, null, 0.3], 0],
    [[54], 0.2],
    [[54, null, 0.3], 0.2],
    [[55], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-dark", 0.8, 0.4, 0],
  ["steps", 2.6, 0.24, 0],
  ["shut", [0, null, -7.6], 0.16, 0.3],
  ["knock", [0, "disciples", 0], 0.16, 0],
  ["creak", [1, "letters", 0], 0.16, 0],
  ["breath", [1, "found", 0], 0.2, 0],
  ["herd", [2], 0.18, -0.1],
  ["steps", [2, "journeyed,", 0], 0.24, 0],
  ["burst", [2, "suddenly", -0.4], 0.32, 0],
  ["light", [2, "shined", -0.4], 0.45, 0],
  ["choir", [3], 0.3, 0],
  ["deep", [4, null, -0.6], 0.24, 0],
  ["light", [7], 0.32, 0],
  ["lyre-day", [8], 0.36, 0],
  ["herd", [8, "hard", 0], 0.16, 0.1],
  ["breath", [9], 0.28, 0],
  ["choir", [11], 0.26, 0],
  ["lyre-open", [12], 0.32, 0],
  ["gust", [13, "hearing", 0], 0.22, 0],
  ["deep", [14, "saw", -0.3], 0.3, 0],
  ["steps", [14, "led", 0], 0.26, 0],
  ["lyre-dark", [15], 0.32, 0],
  ["stars", [16], 0.26, 0],
  ["light", [16, "Lord", -0.4], 0.38, 0],
  ["choir", [17], 0.26, 0],
  ["lyre-open", [21], 0.32, 0],
  ["knock", [21, "house", 0.2], 0.2, 0],
  ["breath", [21, "prayeth,", 0], 0.2, 0],
  ["light", [22, "Ananias", -0.4], 0.32, 0],
  ["steps", [24, "man,", -0.2], 0.2, 0],
  ["cradle", [24, "evil", 0], 0.16, 0],
  ["creak", [25, "authority", 0], 0.16, 0],
  ["light", [26], 0.3, 0],
  ["choir", [27, "chosen", -0.4], 0.28, 0],
  ["thunder-far", [28], 0.3, 0],
  ["steps", [29], 0.26, 0],
  ["gate", [29, "entered", 0], 0.2, 0],
  ["lyre-day", [30], 0.34, 0],
  ["light", [30, "appeared", -0.4], 0.32, 0],
  ["choir", [30, "filled", -0.4], 0.34, 0],
  ["burst", [31, null, -10], 0.12, 0],
  ["light", [31], 0.45, 0],
  ["lyre-day", [31, "received", -0.3], 0.44, 0],
  ["splash", [31, "baptized.", 0.2], 0.32, 0],
  ["pluck", [32], 0.28, 0],
  ["lyre-open", [33], 0.36, 0],
  ["crowd", [34], 0.28, 0],
  ["steps", [35, "destroyed", 0], 0.18, 0],
  ["lyre-day", [36, "increased", -0.2], 0.32, 0],
  ["crowd", [36, "confounded", 0], 0.2, 0],
  ["lyre-dark", [37], 0.36, 0],
  ["gate", [38, "gates", 0], 0.28, 0],
  ["fire", [38, "night", 0], 0.22, 0],
  ["creak", [39], 0.24, 0],
  ["hold", [39, "let", 0], 0.2, 0],
  ["stars", [39, "basket.", 0], 0.3, 0],
  ["lyre-open", [40], 0.36, 0],
  ["knock", [40, "join", 0], 0.32, 0],
  ["shut", [40, "afraid", 0], 0.2, 0],
  ["lyre-day", [41], 0.36, 0],
  ["steps", [41, "brought", 0], 0.2, 0],
  ["light", [41, "seen", -0.3], 0.32, 0],
  ["steps", [42], 0.26, 0],
  ["crowd", [43, "disputed", 0], 0.22, 0],
  ["steps", [43, "went", 0], 0.2, 0],
  ["wings", [44, "sent", 0], 0.24, 0.2],
  ["lyre-open", [45], 0.42, 0],
  ["fold", [45, "rest", 0], 0.2, 0],
  ["fire", [45, "comfort", -0.3], 0.14, 0],
  ["choir", [45, "comfort", -0.2], 0.28, 0],
  ["pipe", [46], 0.3, 0],
  ["steps", [46, "passed", 0], 0.22, 0],
  ["creak", [47], 0.18, 0],
  ["light", [49], 0.36, 0],
  ["choir", [49, "Jesus", -0.2], 0.28, 0],
  ["lyre-day", [50], 0.46, 0],
  ["crowd", [51], 0.24, 0],
  ["pluck", [52], 0.26, 0],
  ["sew", [52, "Tabitha,", 0], 0.3, 0],
  ["lyre-open", [52, "good", -0.2], 0.3, 0],
  ["lyre-dark", [53], 0.36, 0],
  ["breath", [53, "died:", 0], 0.2, 0],
  ["haste", [54, "sent", 0], 0.32, 0],
  ["steps", [55], 0.24, 0],
  ["breath", [55, "weeping,", 0], 0.24, 0],
  ["cradle", [55, "coats", 0], 0.12, 0],
  ["shut", [56, "forth,", 0], 0.24, 0],
  ["light", [57], 0.42, 0],
  ["choir", [57, null, 0], 0.32, 0],
  ["lyre-day", [58], 0.42, 0],
  ["light", [59, "hand,", -0.2], 0.3, 0],
  ["crowd", [59, "alive.", -0.4], 0.26, 0],
  ["lyre-day", [59, "presented", -0.3], 0.4, 0],
  ["wings", [60], 0.24, 0.2],
  ["pipe", [61], 0.26, 0],
  ["stars", [61, null, 1], 0.26, 0],
  ["lyre-end", [61, null, 3], 0.9, 0],
];

export const ACTS_9: Story = {
  folder: "acts-9",
  cover: "06-light",
  lines,
  tones: TONES,
  god: TONES.light,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
