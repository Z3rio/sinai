// Luke 24 in pictures and sounds, on the words of the King James Version: the empty tomb, the road to
// Emmaus, the upper room, and the hill toward Bethany. Jesus is never shown by his face: a man in a
// cloak, seen from behind or far off, also where he breaks the bread and shows his hands and feet,
// and no wound is drawn. The two men in shining garments are two lights, and where he is carried up
// there is cloud and light over the backs of those who look. What John 20 has too, the stone rolled
// away and the linen clothes, are its own drawings.

import { type At, BURN, type Scene, type Single, type Story } from "./film";
import lines from "./luke-24.json";
import { oklch, type Tone } from "./press";

// The ink is the deep blue-violet of the Gospels. The second colour is the gold of John 20: the cloak
// of the risen one, the light that comes with him, and the linen he left in the tomb.
const GOLD = oklch(0.8, 0.16, 78);
const GLOW = oklch(0.86, 0.15, 84);

const TONES = {
  // Very early in the morning, and inside the tomb.
  early: { paper: oklch(0.82, 0.05, 330), ink: oklch(0.17, 0.065, 272), ember: GOLD, dusk: 0.4 },
  tomb: { paper: oklch(0.7, 0.045, 265), ink: oklch(0.12, 0.05, 272), ember: GLOW, dusk: 0.5 },
  shine: { paper: oklch(0.93, 0.07, 88), ink: oklch(0.17, 0.06, 272), ember: GLOW, dusk: 0.12 },
  morning: { paper: oklch(0.95, 0.065, 85), ink: oklch(0.26, 0.075, 262), ember: GOLD, dusk: 0 },
  // What is remembered: Galilee, and the hill outside the city.
  memory: { paper: oklch(0.93, 0.04, 130), ink: oklch(0.27, 0.065, 250), ember: GOLD, dusk: 0.05 },
  grey: { paper: oklch(0.82, 0.025, 265), ink: oklch(0.17, 0.05, 268), ember: GOLD, dusk: 0.35 },
  room: { paper: oklch(0.86, 0.035, 85), ink: oklch(0.17, 0.05, 270), ember: GOLD, dusk: 0.3 },
  // The road, from the day to the evening.
  day: { paper: oklch(0.96, 0.05, 92), ink: oklch(0.27, 0.07, 260), ember: GOLD, dusk: 0 },
  after: { paper: oklch(0.94, 0.06, 78), ink: oklch(0.25, 0.07, 264), ember: GOLD, dusk: 0.05 },
  grove: { paper: oklch(0.78, 0.045, 150), ink: oklch(0.14, 0.05, 262), ember: GOLD, dusk: 0.42 },
  sunset: { paper: oklch(0.9, 0.085, 58), ink: oklch(0.2, 0.075, 272), ember: GLOW, dusk: 0.18 },
  dusk: { paper: oklch(0.83, 0.075, 42), ink: oklch(0.17, 0.07, 274), ember: GOLD, dusk: 0.35 },
  // The house at Emmaus, and the moment they knew him.
  lamp: { paper: oklch(0.87, 0.085, 72), ink: oklch(0.14, 0.05, 276), ember: GOLD, dusk: 0.36 },
  light: { paper: oklch(0.97, 0.06, 92), ink: oklch(0.24, 0.075, 268), ember: GOLD, dusk: 0 },
  night: { paper: oklch(0.78, 0.045, 258), ink: oklch(0.13, 0.055, 268), ember: GOLD, dusk: 0.45 },
  // The upper room by night, before and after he stood in the midst of them.
  hall: { paper: oklch(0.84, 0.065, 70), ink: oklch(0.14, 0.055, 274), ember: GOLD, dusk: 0.38 },
  peace: { paper: oklch(0.93, 0.07, 82), ink: oklch(0.18, 0.06, 272), ember: GOLD, dusk: 0.12 },
  dawn: { paper: oklch(0.94, 0.07, 65), ink: oklch(0.23, 0.08, 270), ember: GOLD, dusk: 0.05 },
  // The hill, and the way home.
  hill: { paper: oklch(0.96, 0.045, 110), ink: oklch(0.27, 0.07, 256), ember: GOLD, dusk: 0 },
  glory: { paper: oklch(0.98, 0.045, 92), ink: oklch(0.28, 0.075, 260), ember: GLOW, dusk: 0 },
  joy: { paper: oklch(0.97, 0.06, 95), ink: oklch(0.28, 0.075, 258), ember: GOLD, dusk: 0 },
} satisfies Record<string, Tone>;

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Very early in the morning, bringing the spices.
  {
    art: "01-spices",
    at: 0,
    tone: "early",
    cam: [
      [0, 0.24, 0.22, 1.7],
      [1, 0.27, 0.27, 1.45],
    ],
  },
  {
    art: "01-spices",
    at: [0, "bringing", -0.3],
    tone: "early",
    cam: [
      [0, 0.4, 0.65, 1.24],
      [1, 0.41, 0.65, 1.35],
    ],
  },
  // The stone rolled away.
  {
    art: "john-20/02-stone",
    at: [1],
    tone: "early",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.66, 0.55, 1.6],
    ],
  },
  {
    art: "02-entered",
    at: [2],
    tone: "tomb",
    cam: [
      [0, 0.52, 0.55, 1.05],
      [1, 0.47, 0.555, 1.13],
    ],
  },
  {
    art: "02-entered",
    at: [3],
    tone: "tomb",
    cam: [
      [0, 0.36, 0.36, 1.6],
      [1, 0.6, 0.4, 1.7],
    ],
  },
  // The two men in shining garments are light.
  {
    art: "03-lights",
    at: [3, "two", -0.4],
    tone: "shine",
    cam: [
      [0, 0.78, 0.57, 1.05],
      [1, 0.55, 0.59, 1.2],
    ],
  },
  {
    art: "04-bowed",
    at: [4],
    tone: "shine",
    cam: [
      [0, 0.5, 0.47, 1.02],
      [1, 0.55, 0.475, 1.08],
    ],
  },
  {
    art: "03-lights",
    at: [5],
    tone: "shine",
    cam: [
      [0, 0.45, 0.4, 1.6],
      [1, 0.55, 0.4, 1.4],
    ],
  },
  // He is not here, but is risen.
  {
    art: "05-risen",
    at: [6],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.47, 0.46, 1.35],
    ],
  },
  {
    art: "06-galilee",
    at: [6, "remember", -0.4],
    tone: "memory",
    cam: [
      [0, 0.5, 0.6, 1.08],
      [1, 0.5, 0.62, 1.3],
    ],
  },
  {
    art: "mark-15/17-golgotha",
    at: [7],
    tone: "grey",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.38, 0.3, 1.5],
    ],
  },
  {
    art: "05-risen",
    at: [7, "third", -0.4],
    tone: "morning",
    cam: [
      [0, 0.44, 0.44, 1.5],
      [1, 0.435, 0.45, 1.8],
    ],
  },
  {
    art: "06-galilee",
    at: [8],
    tone: "memory",
    cam: [
      [0, 0.55, 0.62, 1.35],
      [1, 0.52, 0.6, 1.12],
    ],
  },
  // They returned from the sepulchre.
  {
    art: "07-returned",
    at: [9],
    tone: "morning",
    cam: [
      [0, 0.47, 0.57, 1.05],
      [1, 0.55, 0.59, 1.2],
    ],
  },
  {
    art: "08-told",
    at: [9, "told", -0.3],
    tone: "room",
    cam: [
      [0, 0.5, 0.4, 1.35],
      [1, 0.52, 0.42, 1.5],
    ],
  },
  {
    art: "09-women",
    at: [10],
    tone: "room",
    cam: [
      [0, 0.32, 0.37, 1.7],
      [1, 0.68, 0.37, 1.7],
    ],
  },
  {
    art: "08-told",
    at: [10, "told", -0.4],
    tone: "room",
    cam: [
      [0, 0.4, 0.42, 1.55],
      [1, 0.6, 0.42, 1.5],
    ],
  },
  // As idle tales.
  {
    art: "10-idle",
    at: [11],
    tone: "room",
    cam: [
      [0, 0.4, 0.6, 1.12],
      [1, 0.52, 0.62, 1.35],
    ],
  },
  // Then arose Peter.
  {
    art: "11-peter",
    at: [12],
    tone: "morning",
    cam: [
      [0, 0.5, 0.53, 1.02],
      [1, 0.5, 0.54, 1.1],
    ],
  },
  // The linen clothes, laid by themselves.
  {
    art: "john-20/07-clothes",
    at: [12, "stooping", -0.4],
    tone: "tomb",
    cam: [
      [0, 0.45, 0.55, 1.1],
      [1, 0.4, 0.58, 1.5],
    ],
  },
  {
    art: "12-wondering",
    at: [12, "departed", -0.4],
    tone: "day",
    cam: [
      [0, 0.48, 0.57, 1.05],
      [1, 0.54, 0.592, 1.25],
    ],
  },
  // Two of them went that same day.
  {
    art: "13-road",
    at: [13],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1.04],
      [1, 0.5, 0.52, 1.6],
    ],
  },
  {
    art: "14-emmaus",
    at: [13, "village", -0.4],
    tone: "day",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.455, 1.45],
    ],
  },
  {
    art: "15-talked",
    at: [14],
    tone: "day",
    cam: [
      [0, 0.47, 0.5, 1.04],
      [1, 0.47, 0.505, 1.1],
    ],
  },
  {
    art: "15-talked",
    at: [15],
    tone: "after",
    cam: [
      [0, 0.46, 0.3, 1.6],
      [1, 0.46, 0.32, 1.8],
    ],
  },
  // Jesus himself drew near.
  {
    art: "16-drewnear",
    at: [15, "Jesus", -0.6],
    tone: "after",
    cam: [
      [0, 0.55, 0.535, 1.03],
      [1, 0.47, 0.545, 1.1],
    ],
  },
  // Their eyes were holden.
  {
    art: "18-holden",
    at: [16],
    tone: "grove",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.565, 1.7],
    ],
  },
  {
    art: "17-wentwith",
    at: [17],
    tone: "after",
    cam: [
      [0, 0.5, 0.48, 1.04],
      [1, 0.5, 0.487, 1.2],
    ],
  },
  {
    art: "19-sad",
    at: [18, "as", -0.3],
    tone: "after",
    cam: [
      [0, 0.5, 0.5, 1.04],
      [1, 0.5, 0.5, 1.17],
    ],
  },
  // Cleopas.
  {
    art: "19-sad",
    at: [19],
    tone: "after",
    cam: [
      [0, 0.36, 0.3, 1.75],
      [1, 0.46, 0.31, 1.6],
    ],
  },
  {
    art: "20-stranger",
    at: [20],
    tone: "after",
    cam: [
      [0, 0.62, 0.54, 1.05],
      [1, 0.56, 0.56, 1.2],
    ],
  },
  // What things?
  {
    art: "20-stranger",
    at: [21],
    tone: "after",
    cam: [
      [0, 0.5, 0.44, 1.9],
      [1, 0.5, 0.45, 2.1],
    ],
  },
  // A prophet mighty in deed and word.
  {
    art: "matthew-14/16-multitude",
    at: [24],
    tone: "memory",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.45, 1.45],
    ],
  },
  {
    art: "mark-15/20-three",
    at: [25],
    tone: "grey",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.6, 0.52, 1.5],
    ],
  },
  // But we trusted that it had been he.
  {
    art: "21-palms",
    at: [26],
    tone: "day",
    cam: [
      [0, 0.4, 0.4, 1.15],
      [1, 0.5, 0.5, 1.5],
    ],
  },
  {
    art: "17-wentwith",
    at: [26, "beside", -0.4],
    tone: "after",
    cam: [
      [0, 0.5, 0.3, 1.6],
      [1, 0.5, 0.32, 1.75],
    ],
  },
  // Certain women also of our company.
  {
    art: "01-spices",
    at: [27],
    tone: "early",
    cam: [
      [0, 0.55, 0.64, 1.2],
      [1, 0.52, 0.65, 1.35],
    ],
  },
  {
    art: "02-entered",
    at: [28],
    tone: "tomb",
    cam: [
      [0, 0.66, 0.44, 1.9],
      [1, 0.62, 0.43, 1.6],
    ],
  },
  {
    art: "03-lights",
    at: [28, "vision", -0.6],
    tone: "shine",
    cam: [
      [0, 0.4, 0.585, 1.15],
      [1, 0.75, 0.57, 1.05],
    ],
  },
  {
    art: "john-20/05-ran",
    at: [29],
    tone: "morning",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.6, 0.47, 1.4],
    ],
  },
  // But him they saw not.
  {
    art: "john-20/07-clothes",
    at: [29, "found", -0.4],
    tone: "tomb",
    cam: [
      [0, 0.4, 0.57, 1.45],
      [1, 0.5, 0.5, 1.1],
    ],
  },
  // O fools, and slow of heart.
  {
    art: "22-fools",
    at: [30],
    tone: "sunset",
    cam: [
      [0, 0.5, 0.42, 1.1],
      [1, 0.48, 0.36, 1.4],
    ],
  },
  // To enter into his glory.
  {
    art: "23-glory",
    at: [32],
    tone: "sunset",
    cam: [
      [0, 0.5, 0.5, 1.02],
      [1, 0.5, 0.53, 1.3],
    ],
  },
  // Beginning at Moses and all the prophets.
  {
    art: "exodus-3/03-bush",
    at: [32, null, 0.6],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.5, 0.48, 1.35],
    ],
  },
  {
    art: "isaiah-53/15-lamb",
    at: [33, "prophets", -0.4],
    tone: "grey",
    cam: [
      [0, 0.5, 0.5, 1.05],
      [1, 0.52, 0.47, 1.4],
    ],
  },
  {
    art: "22-fools",
    at: [33, "things", -0.4],
    tone: "sunset",
    cam: [
      [0, 0.55, 0.36, 1.5],
      [1, 0.5, 0.4, 1.2],
    ],
  },
  // They drew nigh unto the village.
  {
    art: "14-emmaus",
    at: [34],
    tone: "sunset",
    cam: [
      [0, 0.44, 0.475, 1.75],
      [1, 0.5, 0.465, 1.5],
    ],
  },
  {
    art: "24-further",
    at: [34, "made", -0.4],
    tone: "dusk",
    cam: [
      [0, 0.4, 0.54, 1.03],
      [1, 0.36, 0.546, 1.12],
    ],
  },
  // Abide with us.
  {
    art: "25-abide",
    at: [35],
    tone: "dusk",
    cam: [
      [0, 0.48, 0.36, 1.5],
      [1, 0.47, 0.34, 1.7],
    ],
  },
  {
    art: "25-abide",
    at: [36, "toward", -0.4],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.3, 1.6],
      [1, 0.5, 0.24, 2],
    ],
  },
  {
    art: "26-wentin",
    at: [37],
    tone: "night",
    cam: [
      [0, 0.49, 0.42, 1.7],
      [1, 0.49, 0.44, 2.05],
    ],
  },
  // As he sat at meat with them.
  {
    art: "27-table",
    at: [38],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.42, 1.2],
      [1, 0.5, 0.38, 1.45],
    ],
    spots: [[BURN, 0.51, 0.115, 0.02, 0.045, 0.03, 1.3]],
  },
  // He took bread, and blessed it, and brake.
  {
    art: "28-bread",
    at: [38, "took", -0.4],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.4, 1.1],
      [1, 0.49, 0.34, 1.5],
    ],
  },
  // And they knew him.
  {
    art: "29-opened",
    at: [39],
    tone: "light",
    cam: [
      [0, 0.5, 0.5, 1.15],
      [1, 0.49, 0.5, 1.4],
    ],
  },
  // He vanished out of their sight.
  {
    art: "30-vanished",
    at: [39, "vanished", -0.5],
    tone: "lamp",
    cam: [
      [0, 0.49, 0.44, 1.25],
      [1, 0.49, 0.44, 1.75],
    ],
    spots: [[BURN, 0.49, 0.31, 0.02, 0.045, 0.03, 1.3]],
  },
  // Did not our heart burn within us?
  {
    art: "31-burn",
    at: [40],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.36, 1.2],
      [1, 0.5, 0.32, 1.6],
    ],
    spots: [[BURN, 0.498, 0.3, 0.025, 0.07, 0.03, 1.3]],
  },
  {
    art: "22-fools",
    at: [41, "talked", -0.5],
    tone: "sunset",
    cam: [
      [0, 0.47, 0.3, 1.7],
      [1, 0.47, 0.32, 1.9],
    ],
  },
  // They rose up the same hour.
  {
    art: "32-samehour",
    at: [42],
    tone: "night",
    cam: [
      [0, 0.5, 0.552, 1.02],
      [1, 0.55, 0.572, 1.15],
    ],
    spots: [[BURN, 0.657, 0.3, 0.035, 0.055, 0.03, 1.5]],
  },
  {
    art: "33-eleven",
    at: [42, "found", -0.4],
    tone: "hall",
    cam: [
      [0, 0.5, 0.44, 1.2],
      [1, 0.51, 0.42, 1.45],
    ],
    spots: [
      [BURN, 0.515, 0.225, 0.015, 0.04, 0.03, 1.3],
      [BURN, 0.12, 0.12, 0.01, 0.03, 0.03, 1.2],
      [BURN, 0.892, 0.13, 0.01, 0.03, 0.03, 1.4],
    ],
  },
  // The Lord is risen indeed.
  {
    art: "33-eleven",
    at: [43],
    tone: "hall",
    cam: [
      [0, 0.2, 0.44, 1.7],
      [1, 0.42, 0.42, 1.6],
    ],
    spots: [
      [BURN, 0.515, 0.225, 0.015, 0.04, 0.03, 1.3],
      [BURN, 0.12, 0.12, 0.01, 0.03, 0.03, 1.2],
      [BURN, 0.892, 0.13, 0.01, 0.03, 0.03, 1.4],
    ],
  },
  {
    art: "34-simon",
    at: [44, "appeared", -0.6],
    tone: "hall",
    cam: [
      [0, 0.5, 0.44, 1.4],
      [1, 0.5, 0.42, 1.7],
    ],
    spots: [
      [BURN, 0.505, 0.17, 0.015, 0.045, 0.03, 1.3],
      [BURN, 0.222, 0.22, 0.012, 0.04, 0.03, 1.2],
      [BURN, 0.364, 0.245, 0.012, 0.04, 0.03, 1.4],
      [BURN, 0.65, 0.245, 0.012, 0.04, 0.03, 1.3],
      [BURN, 0.786, 0.215, 0.012, 0.04, 0.03, 1.2],
    ],
  },
  // Known of them in breaking of bread.
  {
    art: "35-known",
    at: [45],
    tone: "hall",
    cam: [
      [0, 0.455, 0.5, 1],
      [1, 0.46, 0.42, 1.1],
    ],
    spots: [[BURN, 0.49, 0.13, 0.015, 0.045, 0.03, 1.3]],
  },
  // In the midst of them.
  {
    art: "36-midst",
    at: [46, "Jesus", -0.5],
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
  {
    art: "36-midst",
    at: [47],
    tone: "peace",
    cam: [
      [0, 0.5, 0.45, 1.5],
      [1, 0.5, 0.46, 1.35],
    ],
    spots: [
      [BURN, 0.087, 0.267, 0.015, 0.045, 0.03, 1.3],
      [BURN, 0.236, 0.354, 0.01, 0.035, 0.03, 1.2],
      [BURN, 0.774, 0.354, 0.01, 0.035, 0.03, 1.4],
      [BURN, 0.933, 0.267, 0.015, 0.045, 0.03, 1.3],
    ],
  },
  {
    art: "37-affrighted",
    at: [48],
    tone: "hall",
    cam: [
      [0, 0.5, 0.5, 1.08],
      [1, 0.5, 0.525, 1.35],
    ],
  },
  // Why are ye troubled?
  {
    art: "38-troubled",
    at: [49],
    tone: "peace",
    cam: [
      [0, 0.5, 0.3, 1.45],
      [1, 0.5, 0.29, 1.7],
    ],
    spots: [
      [BURN, 0.18, 0.125, 0.015, 0.04, 0.03, 1.3],
      [BURN, 0.835, 0.125, 0.015, 0.04, 0.03, 1.2],
    ],
  },
  // His hands and his feet: a sleeve and a hem, and no wound drawn.
  {
    art: "39-hands",
    at: [50, null, 0.4],
    tone: "peace",
    cam: [
      [0, 0.5, 0.48, 1.05],
      [1, 0.53, 0.47, 1.1],
    ],
    spots: [
      [BURN, 0.342, 0.135, 0.012, 0.04, 0.03, 1.3],
      [BURN, 0.66, 0.135, 0.012, 0.04, 0.03, 1.2],
    ],
  },
  {
    art: "40-feet",
    at: [51, "feet", -0.4],
    tone: "peace",
    cam: [
      [0, 0.5, 0.4, 1.25],
      [1, 0.5, 0.36, 1.6],
    ],
    spots: [[BURN, 0.879, 0.057, 0.015, 0.05, 0.03, 1.3]],
  },
  {
    art: "38-troubled",
    at: [51, "spirit", -0.5],
    tone: "peace",
    cam: [
      [0, 0.5, 0.29, 1.8],
      [1, 0.5, 0.3, 1.5],
    ],
    spots: [
      [BURN, 0.18, 0.125, 0.015, 0.04, 0.03, 1.3],
      [BURN, 0.835, 0.125, 0.015, 0.04, 0.03, 1.2],
    ],
  },
  {
    art: "39-hands",
    at: [52],
    tone: "peace",
    cam: [
      [0, 0.34, 0.42, 1.9],
      [1, 0.5, 0.48, 1.05],
    ],
    spots: [
      [BURN, 0.342, 0.135, 0.012, 0.04, 0.03, 1.3],
      [BURN, 0.66, 0.135, 0.012, 0.04, 0.03, 1.2],
    ],
  },
  // They yet believed not for joy.
  {
    art: "41-joy",
    at: [53],
    tone: "peace",
    cam: [
      [0, 0.5, 0.53, 1.04],
      [1, 0.5, 0.565, 1.35],
    ],
    spots: [
      [BURN, 0.267, 0.18, 0.01, 0.03, 0.03, 1.3],
      [BURN, 0.506, 0.18, 0.01, 0.03, 0.03, 1.2],
      [BURN, 0.731, 0.18, 0.01, 0.03, 0.03, 1.4],
    ],
  },
  {
    art: "42-fish",
    at: [54],
    tone: "lamp",
    cam: [
      [0, 0.5, 0.4, 1.1],
      [1, 0.45, 0.36, 1.35],
    ],
    spots: [[BURN, 0.375, 0.09, 0.025, 0.09, 0.03, 1.3]],
  },
  {
    art: "42-fish",
    at: [55],
    tone: "lamp",
    cam: [
      [0, 0.58, 0.38, 1.6],
      [1, 0.3, 0.36, 1.6],
    ],
    spots: [[BURN, 0.375, 0.09, 0.025, 0.09, 0.03, 1.3]],
  },
  {
    art: "43-eat",
    at: [56],
    tone: "peace",
    cam: [
      [0, 0.5, 0.53, 1.05],
      [1, 0.49, 0.57, 1.35],
    ],
    spots: [[BURN, 0.49, 0.205, 0.015, 0.04, 0.03, 1.3]],
  },
  {
    art: "43-eat",
    at: [57],
    tone: "peace",
    cam: [
      [0, 0.48, 0.42, 2],
      [1, 0.48, 0.42, 1.75],
    ],
    spots: [[BURN, 0.49, 0.205, 0.015, 0.04, 0.03, 1.3]],
  },
  // The law, the prophets and the psalms.
  {
    art: "44-scrolls",
    at: [58, "written", -0.5],
    tone: "lamp",
    cam: [
      [0, 0.45, 0.4, 1.15],
      [1, 0.5, 0.42, 1.5],
    ],
    spots: [[BURN, 0.573, 0.07, 0.025, 0.08, 0.03, 1.3]],
  },
  // Then opened he their understanding.
  {
    art: "45-understood",
    at: [59],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.51, 1.04],
      [1, 0.5, 0.533, 1.24],
    ],
  },
  {
    art: "mark-15/20-three",
    at: [60],
    tone: "grey",
    cam: [
      [0, 0.6, 0.52, 1.5],
      [1, 0.55, 0.47, 1.15],
    ],
  },
  {
    art: "05-risen",
    at: [61, "rise", -0.5],
    tone: "morning",
    cam: [
      [0, 0.47, 0.46, 1.3],
      [1, 0.44, 0.45, 1.6],
    ],
  },
  // Among all nations.
  {
    art: "46-nations",
    at: [62],
    tone: "day",
    cam: [
      [0, 0.5, 0.42, 1.8],
      [1, 0.5, 0.47, 1.1],
    ],
  },
  // Ye are witnesses.
  {
    art: "47-witnesses",
    at: [63],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.497, 1.04],
      [1, 0.5, 0.523, 1.25],
    ],
  },
  {
    art: "45-understood",
    at: [64],
    tone: "dawn",
    cam: [
      [0, 0.53, 0.34, 1.7],
      [1, 0.52, 0.36, 1.5],
    ],
  },
  // Until ye be endued with power from on high.
  {
    art: "48-tarry",
    at: [64, "tarry", -0.5],
    tone: "night",
    cam: [
      [0, 0.55, 0.45, 1.02],
      [1, 0.555, 0.49, 1.35],
    ],
  },
  // As far as to Bethany.
  {
    art: "49-bethany",
    at: [65],
    tone: "hill",
    cam: [
      [0, 0.6, 0.42, 1.35],
      [1, 0.66, 0.41, 1.8],
    ],
  },
  {
    art: "50-blessed",
    at: [65, "lifted", -0.5],
    tone: "hill",
    cam: [
      [0, 0.5, 0.57, 1.02],
      [1, 0.5, 0.53, 1.15],
    ],
  },
  {
    art: "50-blessed",
    at: [66],
    tone: "hill",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.4, 1.7],
    ],
  },
  // Carried up into heaven: cloud and light, and no one in it.
  {
    art: "51-cloud",
    at: [66, "parted", -0.4],
    tone: "glory",
    cam: [
      [0, 0.5, 0.48, 1.02],
      [1, 0.5, 0.3, 1.35],
    ],
  },
  {
    art: "52-worship",
    at: [66, null, 3.4],
    tone: "hill",
    cam: [
      [0, 0.5, 0.6, 1.05],
      [1, 0.5, 0.636, 1.25],
    ],
  },
  // With great joy.
  {
    art: "53-joy",
    at: [67, "returned", -0.4],
    tone: "joy",
    cam: [
      [0, 0.4, 0.42, 1.45],
      [1, 0.55, 0.38, 1.5],
    ],
  },
  {
    art: "54-temple",
    at: [68],
    tone: "joy",
    cam: [
      [0, 0.5, 0.55, 1.04],
      [1, 0.5, 0.572, 1.2],
    ],
  },
  // And the tomb is open, and empty.
  {
    art: "05-risen",
    at: [68, null, 5],
    tone: "morning",
    cam: [
      [0, 0.44, 0.45, 1.7],
      [1, 0.5, 0.5, 1.05],
    ],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 5.8,
  1: 1.4,
  2: 1.5,
  3: 1.2,
  4: 1.8,
  5: 0.9,
  6: 1.5,
  7: 0.8,
  8: 1.6,
  9: 1,
  10: 1.4,
  11: 1.2,
  12: 1.6,
  13: 2.4,
  14: 1.2,
  15: 1.3,
  16: 2,
  17: 1.6,
  19: 1.4,
  21: 1.4,
  22: 0.6,
  23: 1.4,
  25: 1.2,
  26: 1.6,
  27: 1.2,
  28: 1,
  29: 1.2,
  30: 2,
  32: 1.2,
  33: 2.6,
  34: 1.8,
  35: 1.3,
  37: 1.4,
  38: 2.6,
  39: 3.4,
  40: 4.2,
  42: 1.8,
  43: 1.2,
  44: 0.6,
  45: 1.6,
  46: 1.6,
  47: 0.8,
  48: 1.6,
  49: 1.4,
  51: 1.2,
  52: 1.2,
  53: 1.8,
  54: 0.7,
  55: 1.4,
  56: 1.2,
  57: 1.6,
  59: 1.6,
  60: 1.4,
  62: 1.2,
  63: 1.2,
  64: 1.4,
  65: 2.2,
  66: 2,
  67: 5.2,
  68: 2.2,
};

const AFTER = 14;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The garden before the sun, the way back by night, and the city waiting.
  night: [
    [0, 0.3],
    [[0, null, 0.4], 0.3],
    [[1], 0],
    [[41, null, 0.3], 0],
    [[42], 0.28],
    [[42, null, 0.3], 0.28],
    [[43], 0],
    [[63, null, 0.3], 0],
    [[64], 0.2],
    [[64, null, 0.3], 0.2],
    [[65], 0],
  ],
  // The garden in the morning, and the last of the film.
  garden: [
    [[0, null, 0.3], 0],
    [[1], 0.22],
    [[1, null, 0.3], 0.22],
    [[2], 0],
    [[5, null, 0.3], 0],
    [[6], 0.24],
    [[6, null, 0.3], 0.24],
    [[7], 0],
    [[7, null, 0.3], 0],
    [[8], 0.24],
    [[9, null, 0.3], 0.24],
    [[10], 0],
    [[11, null, 0.3], 0],
    [[12], 0.24],
    [[12, null, 0.3], 0.24],
    [[13], 0],
    [[26, null, 0.3], 0],
    [[27], 0.16],
    [[27, null, 0.3], 0.16],
    [[28], 0],
    [[68, null, 3], 0],
    [[68, null, 5.4], 0.36],
    [[68, null, 13], 0.36],
  ],
  // Inside the tomb.
  hall: [
    [[1, null, 0.3], 0],
    [[2], 0.24],
    [[5, null, 0.3], 0.24],
    [[6], 0],
    [[27, null, 0.3], 0],
    [[28], 0.18],
    [[29, null, 0.3], 0.18],
    [[30], 0],
  ],
  // The long road, and the hill.
  dry: [
    [[12, null, 0.3], 0],
    [[13], 0.26],
    [[15, null, 0.3], 0.26],
    [[16], 0],
    [[16, null, 0.3], 0],
    [[17], 0.26],
    [[23, null, 0.3], 0.26],
    [[24], 0],
    [[25, null, 0.3], 0],
    [[26], 0.22],
    [[26, null, 0.3], 0.22],
    [[27], 0],
    [[29, null, 0.3], 0],
    [[30], 0.2],
    [[32, null, 0.3], 0.2],
    [[33], 0],
  ],
  unease: [
    [[6, null, 0.3], 0],
    [[7], 0.2],
    [[7, null, 0.3], 0.2],
    [[8], 0],
    [[15, null, 0.3], 0],
    [[16], 0.2],
    [[16, null, 0.3], 0.2],
    [[17], 0],
    [[24, null, 0.3], 0],
    [[25], 0.22],
    [[25, null, 0.3], 0.22],
    [[26], 0],
    [[47, null, 0.3], 0],
    [[48], 0.24],
    [[48, null, 0.3], 0.24],
    [[49], 0],
    [[60, null, 0.3], 0],
    [[61], 0.14],
    [[61, null, 0.3], 0.14],
    [[62], 0],
  ],
  // Emmaus toward evening, and the upper room by night.
  dusk: [
    [[33, null, 0.3], 0],
    [[34], 0.22],
    [[41, null, 0.3], 0.22],
    [[42], 0],
    [[42, null, 0.3], 0],
    [[43], 0.22],
    [[46, null, 0.3], 0.22],
    [[47], 0],
    [[48, null, 0.3], 0],
    [[49], 0.18],
    [[58, null, 0.3], 0.18],
    [[59], 0],
  ],
  green: [
    [[58, null, 0.3], 0],
    [[59], 0.24],
    [[60, null, 0.3], 0.24],
    [[61], 0],
    [[61, null, 0.3], 0],
    [[62], 0.24],
    [[63, null, 0.3], 0.24],
    [[64], 0],
    [[64, null, 0.3], 0],
    [[65], 0.26],
    [[68, null, 0.3], 0.26],
    [[68, null, 2], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-dark", 0.8, 0.35, 0],
  ["steps", 3.2, 0.26, 0],
  ["stars", [0, "bringing", 0], 0.22, 0],
  ["thunder-far", [1, "stone", -0.2], 0.24, 0.1],
  ["pluck", [2, "found", -0.2], 0.28, 0],
  ["light", [3, "two", -0.4], 0.4, 0],
  ["choir", [3, "shining", -0.2], 0.24, 0],
  ["stars", [5], 0.28, 0],
  ["lyre-day", [6], 0.42, 0],
  ["pipe", [6, "Galilee", -0.4], 0.22, 0],
  ["lyre-dark", [7, "crucified", -0.4], 0.28, 0],
  ["light", [7, "third", -0.3], 0.3, 0],
  ["haste", [9], 0.28, 0],
  ["gate", [9, "told", -0.4], 0.22, 0],
  ["pluck", [10], 0.25, 0],
  ["breath", [11, "idle", -0.2], 0.22, 0],
  ["haste", [12], 0.35, 0],
  ["light", [12, "beheld", -0.2], 0.3, 0],
  ["steps", [12, "departed", 0], 0.25, 0],
  ["lyre-open", [13], 0.35, 0],
  ["steps", [13, "went", 0], 0.22, 0],
  ["steps", [14, null, 0.2], 0.2, 0],
  ["lyre-day", [15, "Jesus", -0.5], 0.4, 0],
  ["steps", [15, "went", 0], 0.24, 0],
  ["leaves", [16], 0.26, 0],
  ["lyre-dark", [18, "sad", -0.2], 0.26, 0],
  ["pluck", [22], 0.22, 0],
  ["crowd", [24, "people", -0.6], 0.16, 0],
  ["thunder-far", [25, "crucified", -0.4], 0.26, 0],
  ["gust", [26], 0.22, 0],
  ["light", [28, "vision", -0.4], 0.26, 0],
  ["haste", [29], 0.25, 0],
  ["lyre-dark", [29, "him", -0.3], 0.28, 0],
  ["gust", [31], 0.2, 0],
  ["choir", [32, "glory", -0.6], 0.28, 0],
  ["burst", [32, null, 0.7], 0.18, 0],
  ["herd", [34], 0.16, 0.2],
  ["steps", [34, "made", 0], 0.22, -0.1],
  ["lyre-dark", [36, "evening", -0.4], 0.28, 0],
  ["creak", [37], 0.25, 0],
  ["lyre-open", [38], 0.3, 0],
  ["stars", [38, "brake", -0.3], 0.35, 0],
  ["light", [39], 0.45, 0],
  ["choir", [39, "knew", -0.4], 0.3, 0],
  ["breath", [39, "vanished", 0], 0.3, 0],
  ["stars", [39, null, 1.2], 0.28, 0],
  ["fire", [41, "burn", -0.4], 0.2, 0],
  ["haste", [42], 0.32, 0],
  ["gate", [42, "found", -0.4], 0.28, 0],
  ["lyre-day", [44], 0.45, 0],
  ["crowd", [44, null, 0.1], 0.18, 0],
  ["pluck", [45, "breaking", -0.2], 0.26, 0],
  ["light", [46, "Jesus", -0.4], 0.45, 0],
  ["lyre-day", [47], 0.35, 0],
  ["breath", [48, "terrified", -0.2], 0.3, 0],
  ["stars", [51, "hands", -0.2], 0.28, 0],
  ["stars", [52, "hands", -0.2], 0.24, 0],
  ["lyre-day", [53], 0.4, 0],
  ["crowd", [53, "joy", -0.2], 0.16, 0],
  ["pluck", [55, "fish", -0.2], 0.24, 0],
  ["fold", [58, "written", -0.3], 0.25, 0],
  ["gate", [59], 0.25, 0],
  ["light", [59, "understanding", -0.4], 0.35, 0],
  ["lyre-dark", [61], 0.26, 0],
  ["lyre-day", [61, "rise", -0.3], 0.35, 0],
  ["gust", [62, "nations", -0.6], 0.25, 0],
  ["rise", [64, "send", -0.2], 0.25, 0],
  ["stars", [64, "power", -0.3], 0.35, 0],
  ["steps", [65], 0.25, 0],
  ["lyre-open", [65, "blessed", -0.4], 0.35, 0],
  ["light", [66, "parted", -0.3], 0.45, 0],
  ["choir", [66, "carried", -0.3], 0.4, 0],
  ["gust", [66, null, 0.6], 0.25, 0],
  ["lyre-day", [67, "returned", -0.3], 0.42, 0],
  ["haste", [67, "returned", 0], 0.2, 0],
  ["crowd", [68], 0.24, 0],
  ["choir", [68, "praising", -0.3], 0.3, 0],
  ["wings", [68, null, 0.8], 0.22, 0.2],
  ["lyre-end", [68, null, 3], 0.9, 0],
];

export const LUKE_24: Story = {
  folder: "luke-24",
  cover: "28-bread",
  lines,
  tones: TONES,
  god: TONES.peace,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
