// Job 38 in pictures and sounds, on the words of the King James Version: the LORD answers Job out
// of the whirlwind, and asks. God is not shown: the whirlwind is wind and dust, and his voice a
// light within it. Job is a small covered shape, seen from behind. The rest is what he is asked
// about, as places and things: the foundations of the earth and the line stretched upon it, the
// sea shut up with doors, the dayspring, the gates of death with nothing in them, the treasures
// of the snow and of the hail, rain where no man is, the Pleiades and Orion as stars only, the
// lions and the ravens, whole and alive. The morning stars and the sons of God are stars and light.

import { type At, type Scene, type Single, type Story, SWELL, WIND } from "./film";
import lines from "./job-38.json";
import { oklch, type Tone } from "./press";

// The second colour is light and nothing else: the voice in the whirlwind, the morning stars and
// the shout of joy, the dayspring, the place where light dwells, lightning, and the stars.
const LIGHT = oklch(0.78, 0.16, 78);

const TONES = {
  whirl: { paper: oklch(0.89, 0.05, 76), ink: oklch(0.2, 0.04, 46), ember: LIGHT, dusk: 0.2 },
  // While the LORD speaks to Job.
  word: { paper: oklch(0.955, 0.06, 90), ink: oklch(0.21, 0.045, 50), ember: LIGHT, dusk: 0.05 },
  // The foundations, the springs of the sea and the search of the depth.
  deep: { paper: oklch(0.87, 0.03, 232), ink: oklch(0.18, 0.04, 250), ember: LIGHT, dusk: 0.3 },
  earth: { paper: oklch(0.935, 0.045, 88), ink: oklch(0.23, 0.04, 56), ember: LIGHT, dusk: 0.05 },
  night: { paper: oklch(0.87, 0.03, 262), ink: oklch(0.14, 0.04, 268), ember: LIGHT, dusk: 0.3 },
  sea: { paper: oklch(0.92, 0.03, 215), ink: oklch(0.2, 0.05, 236), ember: LIGHT, dusk: 0.1 },
  dawn: { paper: oklch(0.94, 0.06, 80), ink: oklch(0.22, 0.05, 32), ember: LIGHT, dusk: 0.08 },
  // The gates of death, and the place of darkness.
  death: { paper: oklch(0.8, 0.015, 262), ink: oklch(0.13, 0.02, 266), ember: LIGHT, dusk: 0.5 },
  snow: { paper: oklch(0.96, 0.015, 236), ink: oklch(0.22, 0.04, 250), ember: LIGHT, dusk: 0.04 },
  storm: { paper: oklch(0.84, 0.03, 246), ink: oklch(0.16, 0.04, 256), ember: LIGHT, dusk: 0.4 },
  desert: { paper: oklch(0.9, 0.055, 70), ink: oklch(0.21, 0.045, 40), ember: LIGHT, dusk: 0.15 },
  green: { paper: oklch(0.94, 0.06, 110), ink: oklch(0.23, 0.055, 145), ember: LIGHT, dusk: 0 },
  // The lions and the ravens, at evening.
  dusk: { paper: oklch(0.88, 0.07, 60), ink: oklch(0.19, 0.05, 30), ember: LIGHT, dusk: 0.25 },
} satisfies Record<string, Tone>;

// Things in the air: [kind, how many, how fast, how large]: dust driven, motes of light, rain.
const DUST: Scene["bits"] = [3, 0.03, 0.8, 0.1];
const MOTES: Scene["bits"] = [1, 0.04, 0.3, 0.14];
const DROPS: Scene["bits"] = [5, 0.07, 2.6, 0.22];
const RAIN: Scene["bits"] = [5, 0.2, 3.4, 0.34];

// As in genesis-3.ts: cam [how far through the scene, x, y, zoom].
const SCENES: Scene[] = [
  // Out of the whirlwind.
  {
    art: "02-answered",
    at: 0,
    tone: "whirl",
    cam: [
      [0, 0.34, 0.66, 1.4],
      [1, 0.3, 0.69, 1.9],
    ],
    bits: DUST,
    spots: [[WIND, 0.5, 0.36, 1, 0.72, 0.014, 1.3]],
    rays: [0.5, 0.3, 0.04, 1],
  },
  {
    art: "01-whirlwind",
    at: [0, "out", -0.3],
    tone: "whirl",
    cam: [
      [0, 0.58, 0.4, 1.3],
      [1, 0.62, 0.24, 1.9],
    ],
    bits: DUST,
    spots: [[WIND, 0.55, 0.33, 1, 0.66, 0.014, 1.3]],
    rays: [0.62, 0.18, 0.035, 1],
  },
  // Who is this?
  {
    art: "02-answered",
    at: [1],
    tone: "whirl",
    cam: [
      [0, 0.5, 0.34, 1.25],
      [1, 0.5, 0.3, 1.6],
    ],
    bits: DUST,
    spots: [[WIND, 0.5, 0.36, 1, 0.72, 0.014, 1.3]],
    rays: [0.5, 0.3, 0.04, 1],
  },
  {
    art: "03-gird",
    at: [2],
    tone: "whirl",
    cam: [
      [0, 0.16, 0.53, 1.3],
      [1, 0.16, 0.545, 1.6],
    ],
    bits: DUST,
    spots: [[WIND, 0.55, 0.3, 1, 0.6, 0.014, 1.3]],
    rays: [0.6, 0.25, 0.035, 1],
  },
  {
    art: "02-answered",
    at: [2, "for", -0.3],
    tone: "whirl",
    cam: [
      [0, 0.3, 0.67, 1.5],
      [1, 0.3, 0.7, 2.2],
    ],
    bits: DUST,
    spots: [[WIND, 0.5, 0.36, 1, 0.72, 0.014, 1.3]],
    rays: [0.5, 0.3, 0.04, 1],
  },
  // The foundations of the earth.
  {
    art: "04-foundations",
    at: [3],
    tone: "deep",
    cam: [
      [0, 0.5, 0.33, 1.3],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  {
    art: "03-gird",
    at: [3, "declare,", -0.3],
    tone: "whirl",
    cam: [
      [0, 0.16, 0.555, 2.2],
      [1, 0.16, 0.56, 1.9],
    ],
    bits: DUST,
    spots: [[WIND, 0.55, 0.3, 1, 0.6, 0.014, 1.3]],
    rays: [0.6, 0.25, 0.035, 1],
  },
  {
    art: "05-line",
    at: [4],
    tone: "earth",
    cam: [
      [0, 0.34, 0.7, 1.7],
      [1, 0.36, 0.55, 1.4],
    ],
    told: true,
  },
  {
    art: "05-line",
    at: [4, "or", -0.3],
    tone: "earth",
    cam: [
      [0, 0.31, 0.45, 1.6],
      [1, 0.75, 0.24, 2],
    ],
    told: true,
  },
  {
    art: "04-foundations",
    at: [5],
    tone: "deep",
    cam: [
      [0, 0.28, 0.6, 1.8],
      [1, 0.72, 0.6, 1.8],
    ],
    told: true,
  },
  {
    art: "06-cornerstone",
    at: [5, "or", -0.3],
    tone: "earth",
    cam: [
      [0, 0.5, 0.58, 1.2],
      [1, 0.5, 0.38, 1.5],
    ],
    told: true,
  },
  // The morning stars sang together.
  {
    art: "07-morningstars",
    at: [6],
    tone: "night",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.35, 1.4],
    ],
    told: true,
  },
  {
    art: "08-joy",
    at: [6, "and", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.62, 1.4],
      [1, 0.5, 0.45, 1],
    ],
    told: true,
    bits: MOTES,
    rays: [0.5, 0.8, 0.05, 1],
  },
  // The sea shut up with doors.
  {
    art: "09-seadoors",
    at: [7],
    tone: "sea",
    cam: [
      [0, 0.5, 0.44, 1],
      [1, 0.5, 0.36, 1.35],
    ],
    told: true,
    spots: [[SWELL, 0.5, 0.72, 1, 0.3, 0.02, 1.1]],
  },
  {
    art: "09-seadoors",
    at: [7, "when", -0.3],
    tone: "sea",
    cam: [
      [0, 0.42, 0.62, 1.6],
      [1, 0.66, 0.64, 1.6],
    ],
    told: true,
    spots: [[SWELL, 0.5, 0.72, 1, 0.3, 0.02, 1.1]],
  },
  // The cloud its garment.
  {
    art: "10-swaddled",
    at: [8],
    tone: "sea",
    cam: [
      [0, 0.39, 0.38, 1.3],
      [1, 0.54, 0.5, 1.1],
    ],
    told: true,
  },
  {
    art: "10-swaddled",
    at: [8, "and", -0.3],
    tone: "deep",
    cam: [
      [0, 0.68, 0.6, 1.6],
      [1, 0.45, 0.5, 1.3],
    ],
    told: true,
  },
  {
    art: "11-waves",
    at: [9],
    tone: "sea",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.6, 0.52, 1.3],
    ],
    told: true,
    spots: [[SWELL, 0.3, 0.4, 0.6, 0.6, 0.016, 1.1]],
  },
  {
    art: "09-seadoors",
    at: [9, "and", -0.3],
    tone: "sea",
    cam: [
      [0, 0.32, 0.32, 1.8],
      [1, 0.7, 0.32, 1.8],
    ],
    told: true,
    spots: [[SWELL, 0.5, 0.72, 1, 0.3, 0.02, 1.1]],
  },
  // Hitherto shalt thou come, but no further.
  {
    art: "11-waves",
    at: [10],
    tone: "sea",
    cam: [
      [0, 0.68, 0.35, 1.7],
      [1, 0.5, 0.68, 1.7],
    ],
    told: true,
    spots: [[SWELL, 0.3, 0.4, 0.6, 0.6, 0.016, 1.1]],
  },
  {
    art: "11-waves",
    at: [10, "and", -0.3],
    tone: "sea",
    cam: [
      [0, 0.32, 0.3, 1.6],
      [1, 0.42, 0.42, 1.2],
    ],
    told: true,
    spots: [[SWELL, 0.3, 0.4, 0.6, 0.6, 0.016, 1.1]],
  },
  // The dayspring.
  {
    art: "12-dayspring",
    at: [11],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.62, 1.4],
      [1, 0.5, 0.42, 1.2],
    ],
    told: true,
    rays: [0.5, 0.38, 0.05, 1],
  },
  {
    art: "12-dayspring",
    at: [11, "and", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.4, 1.5],
      [1, 0.5, 0.36, 2],
    ],
    told: true,
    rays: [0.5, 0.38, 0.05, 1],
  },
  {
    art: "13-shaken",
    at: [12],
    tone: "dawn",
    cam: [
      [0, 0.4, 0.36, 1.5],
      [1, 0.6, 0.32, 1.5],
    ],
    told: true,
  },
  {
    art: "13b-away",
    at: [12, "that", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.55, 0.615, 1.3],
      [1, 0.55, 0.66, 1.9],
    ],
    told: true,
  },
  {
    art: "14-clay",
    at: [13],
    tone: "dawn",
    cam: [
      [0, 0.36, 0.55, 1.5],
      [1, 0.61, 0.42, 1.3],
    ],
    told: true,
  },
  {
    art: "13b-away",
    at: [14],
    tone: "death",
    cam: [
      [0, 0.57, 0.64, 1.6],
      [1, 0.56, 0.65, 2],
    ],
    told: true,
  },
  // The springs of the sea.
  {
    art: "15-springs",
    at: [15],
    tone: "deep",
    cam: [
      [0, 0.36, 0.5, 1.4],
      [1, 0.42, 0.36, 1.2],
    ],
    told: true,
    spots: [[SWELL, 0.3, 0.4, 0.5, 0.6, 0.012, 1.2]],
  },
  {
    art: "15-springs",
    at: [15, "or", -0.3],
    tone: "deep",
    cam: [
      [0, 0.55, 0.5, 1.4],
      [1, 0.7, 0.6, 1.9],
    ],
    told: true,
    spots: [[SWELL, 0.3, 0.4, 0.5, 0.6, 0.012, 1.2]],
  },
  // The gates of death.
  {
    art: "16-gates",
    at: [16],
    tone: "death",
    cam: [
      [0, 0.5, 0.45, 1],
      [1, 0.54, 0.45, 1.3],
    ],
    told: true,
  },
  {
    art: "16-gates",
    at: [16, "or", -0.3],
    tone: "death",
    cam: [
      [0, 0.56, 0.55, 1.6],
      [1, 0.57, 0.42, 2.3],
    ],
    told: true,
  },
  // The breadth of the earth.
  {
    art: "17-breadth",
    at: [17],
    tone: "earth",
    cam: [
      [0, 0.42, 0.55, 1.6],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  {
    art: "02-answered",
    at: [17, "declare", -0.3],
    tone: "whirl",
    cam: [
      [0, 0.3, 0.69, 1.9],
      [1, 0.32, 0.67, 1.5],
    ],
    bits: DUST,
    spots: [[WIND, 0.5, 0.36, 1, 0.72, 0.014, 1.3]],
    rays: [0.5, 0.3, 0.04, 1],
  },
  // The way where light dwelleth.
  {
    art: "18-lightdwells",
    at: [18],
    tone: "dawn",
    cam: [
      [0, 0.56, 0.66, 1.5],
      [1, 0.5, 0.38, 1.3],
    ],
    told: true,
    rays: [0.5, 0.2, 0.045, 1],
  },
  {
    art: "19-darkness",
    at: [18, "and", -0.3],
    tone: "death",
    cam: [
      [0, 0.35, 0.5, 1.2],
      [1, 0.5, 0.55, 1.4],
    ],
    told: true,
  },
  {
    art: "19-darkness",
    at: [19],
    tone: "death",
    cam: [
      [0, 0.4, 0.7, 1.6],
      [1, 0.5, 0.72, 1.9],
    ],
    told: true,
  },
  {
    art: "18-lightdwells",
    at: [19, "and", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.3, 1.9],
      [1, 0.5, 0.45, 1.2],
    ],
    told: true,
    rays: [0.5, 0.2, 0.045, 1],
  },
  // Knowest thou it?
  {
    art: "03-gird",
    at: [20],
    tone: "whirl",
    cam: [
      [0, 0.16, 0.56, 1.9],
      [1, 0.16, 0.535, 1.4],
    ],
    bits: DUST,
    spots: [[WIND, 0.55, 0.3, 1, 0.6, 0.014, 1.3]],
    rays: [0.6, 0.25, 0.035, 1],
  },
  {
    art: "01-whirlwind",
    at: [20, "or", -0.3],
    tone: "whirl",
    cam: [
      [0, 0.6, 0.38, 1.2],
      [1, 0.58, 0.4, 1.4],
    ],
    bits: DUST,
    spots: [[WIND, 0.55, 0.33, 1, 0.66, 0.014, 1.3]],
    rays: [0.62, 0.18, 0.035, 1],
  },
  // The treasures of the snow and of the hail.
  {
    art: "20-snow",
    at: [21],
    tone: "snow",
    cam: [
      [0, 0.5, 0.36, 1.2],
      [1, 0.5, 0.58, 1.3],
    ],
    told: true,
  },
  {
    art: "21-hail",
    at: [21, "or", -0.3],
    tone: "storm",
    cam: [
      [0, 0.45, 0.34, 1.3],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "21-hail",
    at: [22],
    tone: "storm",
    cam: [
      [0, 0.69, 0.55, 1.6],
      [1, 0.42, 0.66, 1.5],
    ],
    told: true,
    bits: RAIN,
  },
  // The light parted, and the east wind.
  {
    art: "22-parted",
    at: [23],
    tone: "dawn",
    cam: [
      [0, 0.5, 0.33, 1.4],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
    spots: [[WIND, 0.5, 0.72, 1, 0.5, 0.012, 1.3]],
    rays: [0.52, 0.25, 0.04, 1],
  },
  {
    art: "22-parted",
    at: [23, "which", -0.3],
    tone: "dawn",
    cam: [
      [0, 0.32, 0.62, 1.7],
      [1, 0.68, 0.6, 1.7],
    ],
    told: true,
    spots: [[WIND, 0.5, 0.72, 1, 0.5, 0.012, 1.3]],
    rays: [0.52, 0.25, 0.04, 1],
  },
  // A watercourse, and a way for the lightning.
  {
    art: "23-watercourse",
    at: [24],
    tone: "storm",
    cam: [
      [0, 0.55, 0.32, 1.4],
      [1, 0.42, 0.6, 1.3],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "24-lightning",
    at: [24, "or", -0.3],
    tone: "storm",
    cam: [
      [0, 0.5, 0.5, 1],
      [1, 0.5, 0.55, 1.3],
    ],
    told: true,
  },
  // Rain where no man is.
  {
    art: "25-wilderness",
    at: [25],
    tone: "desert",
    cam: [
      [0, 0.55, 0.33, 1.3],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "25-wilderness",
    at: [25, "where", -0.3],
    tone: "desert",
    cam: [
      [0, 0.34, 0.6, 1.7],
      [1, 0.68, 0.6, 1.7],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "25-wilderness",
    at: [25, "wherein", -0.3],
    tone: "desert",
    cam: [
      [0, 0.6, 0.68, 1.5],
      [1, 0.5, 0.5, 1.1],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "26-bud",
    at: [26],
    tone: "green",
    cam: [
      [0, 0.6, 0.72, 1.8],
      [1, 0.45, 0.6, 1.4],
    ],
    told: true,
    bits: DROPS,
  },
  {
    art: "26-bud",
    at: [26, "cause", -0.6],
    tone: "green",
    cam: [
      [0, 0.6, 0.55, 1.4],
      [1, 0.73, 0.52, 1.9],
    ],
    told: true,
  },
  {
    art: "27-dew",
    at: [27],
    tone: "green",
    cam: [
      [0, 0.3, 0.62, 1.7],
      [1, 0.52, 0.42, 1.4],
    ],
    told: true,
  },
  // The ice, and the hoary frost of heaven.
  {
    art: "29-frozen",
    at: [28],
    tone: "snow",
    cam: [
      [0, 0.5, 0.42, 1.3],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  {
    art: "28-frost",
    at: [28, "and", -0.3],
    tone: "snow",
    cam: [
      [0, 0.34, 0.36, 1.5],
      [1, 0.6, 0.6, 1.5],
    ],
    told: true,
  },
  {
    art: "29-frozen",
    at: [29],
    tone: "snow",
    cam: [
      [0, 0.35, 0.6, 1.8],
      [1, 0.65, 0.5, 1.5],
    ],
    told: true,
  },
  // Pleiades and Orion.
  {
    art: "30-pleiades",
    at: [30],
    tone: "night",
    cam: [
      [0, 0.14, 0.3, 1.4],
      [1, 0.12, 0.166, 2.6],
    ],
    told: true,
  },
  {
    art: "30-pleiades",
    at: [30, "or", -0.3],
    tone: "night",
    cam: [
      [0, 0.82, 0.33, 1.3],
      [1, 0.82, 0.31, 1.7],
    ],
    told: true,
  },
  {
    art: "31-mazzaroth",
    at: [31],
    tone: "night",
    cam: [
      [0, 0.34, 0.36, 1.5],
      [1, 0.66, 0.3, 1.5],
    ],
    told: true,
  },
  {
    art: "31-mazzaroth",
    at: [31, "or", -0.3],
    tone: "night",
    cam: [
      [0, 0.36, 0.45, 1.5],
      [1, 0.28, 0.5, 2.2],
    ],
    told: true,
  },
  // The ordinances of heaven.
  {
    art: "07-morningstars",
    at: [32],
    tone: "night",
    cam: [
      [0, 0.5, 0.3, 1.3],
      [1, 0.5, 0.4, 1.1],
    ],
    told: true,
  },
  {
    art: "31-mazzaroth",
    at: [32, "canst", -0.3],
    tone: "night",
    cam: [
      [0, 0.5, 0.36, 1.2],
      [1, 0.62, 0.66, 1.5],
    ],
    told: true,
  },
  // The clouds.
  {
    art: "32-clouds",
    at: [33],
    tone: "storm",
    cam: [
      [0, 0.5, 0.58, 1.3],
      [1, 0.55, 0.3, 1.4],
    ],
    told: true,
  },
  {
    art: "32-clouds",
    at: [33, "that", -0.3],
    tone: "storm",
    cam: [
      [0, 0.34, 0.52, 1.6],
      [1, 0.32, 0.6, 1.9],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "24-lightning",
    at: [34],
    tone: "storm",
    cam: [
      [0, 0.5, 0.32, 1.5],
      [1, 0.5, 0.58, 1.5],
    ],
    told: true,
  },
  {
    art: "24-lightning",
    at: [34, "and", -0.3],
    tone: "storm",
    cam: [
      [0, 0.5, 0.6, 1.9],
      [1, 0.5, 0.5, 1.1],
    ],
    told: true,
  },
  // Who hath put wisdom in the inward parts?
  {
    art: "02-answered",
    at: [35],
    tone: "whirl",
    cam: [
      [0, 0.5, 0.3, 1.8],
      [1, 0.5, 0.34, 1.3],
    ],
    bits: DUST,
    spots: [[WIND, 0.5, 0.36, 1, 0.72, 0.014, 1.3]],
    rays: [0.5, 0.3, 0.04, 1],
  },
  {
    art: "03-gird",
    at: [35, "or", -0.3],
    tone: "whirl",
    cam: [
      [0, 0.16, 0.54, 1.5],
      [1, 0.16, 0.555, 2.1],
    ],
    bits: DUST,
    spots: [[WIND, 0.55, 0.3, 1, 0.6, 0.014, 1.3]],
    rays: [0.6, 0.25, 0.035, 1],
  },
  {
    art: "32-clouds",
    at: [36],
    tone: "storm",
    cam: [
      [0, 0.31, 0.27, 1.6],
      [1, 0.69, 0.3, 1.6],
    ],
    told: true,
  },
  {
    art: "23-watercourse",
    at: [36, "or", -0.3],
    tone: "storm",
    cam: [
      [0, 0.36, 0.23, 1.9],
      [1, 0.64, 0.24, 1.9],
    ],
    told: true,
    bits: RAIN,
  },
  {
    art: "33-clods",
    at: [37],
    tone: "desert",
    cam: [
      [0, 0.32, 0.56, 1.6],
      [1, 0.6, 0.52, 1.3],
    ],
    told: true,
    bits: DROPS,
  },
  // The lions.
  {
    art: "34-lioness",
    at: [38],
    tone: "dusk",
    cam: [
      [0, 0.5, 0.46, 1],
      [1, 0.42, 0.44, 1.5],
    ],
    told: true,
  },
  {
    art: "35-den",
    at: [38, "or", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.48, 0.45, 1.1],
      [1, 0.48, 0.58, 1.6],
    ],
    told: true,
  },
  {
    art: "35-den",
    at: [39],
    tone: "dusk",
    cam: [
      [0, 0.32, 0.62, 2],
      [1, 0.66, 0.62, 2],
    ],
    told: true,
  },
  {
    art: "34-lioness",
    at: [39, "and", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.42, 0.4, 1.8],
      [1, 0.6, 0.45, 1.3],
    ],
    told: true,
  },
  // The ravens.
  {
    art: "36-raven",
    at: [40],
    tone: "dusk",
    cam: [
      [0, 0.72, 0.3, 1.4],
      [1, 0.76, 0.24, 1.8],
    ],
    told: true,
  },
  {
    art: "36-raven",
    at: [40, "when", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.36, 0.5, 1.6],
      [1, 0.33, 0.46, 2],
    ],
    told: true,
  },
  {
    art: "36-raven",
    at: [40, "they", -0.3],
    tone: "dusk",
    cam: [
      [0, 0.6, 0.55, 1.3],
      [1, 0.5, 0.5, 1],
    ],
    told: true,
  },
  {
    art: "02-answered",
    at: [40, null, 2.5],
    tone: "whirl",
    cam: [
      [0, 0.3, 0.7, 2.2],
      [1, 0.34, 0.66, 1.4],
    ],
    bits: DUST,
    spots: [[WIND, 0.5, 0.36, 1, 0.72, 0.014, 1.3]],
    rays: [0.5, 0.3, 0.04, 1],
  },
];

// Pauses before a line, in seconds.
const HOLD: Record<number, number> = {
  0: 6,
  1: 2.2,
  2: 1.4,
  3: 2.6,
  4: 1.2,
  5: 1.2,
  6: 1.8,
  7: 2.2,
  8: 1,
  9: 0.9,
  10: 1,
  11: 2.2,
  12: 0.9,
  13: 1,
  14: 1,
  15: 2,
  16: 1.8,
  17: 1.8,
  18: 1.6,
  19: 0.9,
  20: 1.6,
  21: 2.2,
  22: 0.9,
  23: 1.8,
  24: 1.6,
  25: 0.9,
  26: 0.9,
  27: 1.4,
  28: 1.4,
  29: 1,
  30: 2.4,
  31: 1.2,
  32: 1.4,
  33: 1.8,
  34: 1.2,
  35: 2,
  36: 1.4,
  37: 0.9,
  38: 2.2,
  39: 0.9,
  40: 1.8,
};

const AFTER = 12;

// The ground of sound: [when, how loud], faded in between.
const BEDS: Record<string, [At, number][]> = {
  // The wind of the whirlwind over the plain, and the dry ground.
  dry: [
    [0, 0.45],
    [5, 0.45],
    [[0], 0.3],
    [[2, null, 0.3], 0.3],
    [[3], 0],
    [[19, null, 0.3], 0],
    [[20], 0.3],
    [[20, null, 0.3], 0.3],
    [[21], 0],
    [[22, null, 0.3], 0],
    [[23], 0.2],
    [[23, null, 0.3], 0.2],
    [[24], 0],
    [[34, null, 0.3], 0],
    [[35], 0.3],
    [[35, null, 0.3], 0.3],
    [[36], 0],
    [[36, null, 0.3], 0],
    [[37], 0.25],
    [[37, null, 0.3], 0.25],
    [[38], 0],
    [[40, null, 1.5], 0],
    [[40, null, 3], 0.4],
    [[40, null, 11], 0.4],
  ],
  // Under the earth and under the sea; the gates of death and the place of darkness.
  deep: [
    [[2, null, 0.3], 0],
    [[3], 0.25],
    [[5, null, 0.3], 0.25],
    [[6], 0],
    [[14, null, 0.3], 0],
    [[15], 0.35],
    [[16, null, 0.3], 0.35],
    [[17], 0],
    [[17, null, 0.3], 0],
    [[18], 0.2],
    [[19, null, 0.3], 0.2],
    [[20], 0],
  ],
  // The morning stars, and the ordinances of heaven.
  night: [
    [[5, null, 0.3], 0],
    [[6], 0.3],
    [[6, null, 0.3], 0.3],
    [[7], 0],
    [[29, null, 0.3], 0],
    [[30], 0.35],
    [[32, null, 0.3], 0.35],
    [[33], 0],
  ],
  sea: [
    [[6, null, 0.3], 0],
    [[7], 0.35],
    [[10, null, 0.3], 0.35],
    [[11], 0],
  ],
  // Hail, the watercourse, rain on the wilderness, the bottles of heaven.
  rain: [
    [[21, "or", -0.3], 0],
    [[21, "or", 0.5], 0.3],
    [[22, null, 0.3], 0.3],
    [[23], 0],
    [[23, null, 0.3], 0],
    [[24], 0.35],
    [[25, null, 0.3], 0.35],
    [[26], 0.2],
    [[26, "cause", -0.6], 0.2],
    [[26, "cause", 0.4], 0],
    [[33, "that", -0.3], 0],
    [[33, "that", 0.5], 0.3],
    [[33, null, 0.3], 0.3],
    [[34], 0.12],
    [[34, null, 0.3], 0.12],
    [[35], 0],
    [[36, "or", -0.3], 0],
    [[36, "or", 0.5], 0.3],
    [[36, null, 0.3], 0.3],
    [[37], 0.1],
    [[37, null, 0.3], 0.1],
    [[38], 0],
  ],
  // The morning, and the tender herb.
  green: [
    [[10, null, 0.3], 0],
    [[11], 0.15],
    [[13, null, 0.3], 0.15],
    [[14], 0],
    [[26, "cause", -0.6], 0],
    [[26, "cause", 0.4], 0.3],
    [[27, null, 0.3], 0.3],
    [[28], 0],
  ],
  // The lions and the ravens at evening.
  dusk: [
    [[37, null, 0.3], 0],
    [[38], 0.3],
    [[40, null, 0.3], 0.3],
    [[40, null, 2], 0],
  ],
};

// Single sounds: [name, when, how loud, left to right].
const SOUNDS: Single[] = [
  ["lyre-open", 0.8, 0.4, 0],
  ["thunder-far", 3.4, 0.35, 0],
  ["gust", [0, "out", -0.4], 0.45, 0],
  ["thunder", [0, null, 0.4], 0.3, 0],
  ["gust", [2, "for", -0.3], 0.35, 0],
  ["lyre-dark", [3], 0.3, 0],
  ["knock", [5, "laid", -0.1], 0.25, 0],
  ["stars", [6], 0.3, 0],
  ["choir", [6, "and", -0.3], 0.3, 0],
  ["light", [6, "shouted", -0.2], 0.3, 0],
  ["burst", [7, "when", -0.3], 0.35, 0],
  ["shut", [9, "and", -0.2], 0.3, 0],
  ["lyre-day", [11], 0.3, 0],
  ["light", [11, "and", -0.3], 0.3, 0],
  ["haste", [12, "that", -0.2], 0.2, 0.2],
  ["lyre-dark", [14], 0.25, 0],
  ["lyre-dark", [16], 0.3, 0],
  ["gust", [17], 0.25, 0],
  ["light", [18], 0.3, 0],
  ["lyre-dark", [18, "and", -0.3], 0.25, 0],
  ["gust", [20], 0.3, 0],
  ["thunder-far", [21, "or", -0.3], 0.3, 0],
  ["thunder", [22, "day", -0.4], 0.3, 0],
  ["light", [23], 0.3, 0],
  ["gust", [23, "which", -0.3], 0.35, 0],
  ["thunder", [24, "lightning", -0.2], 0.4, 0],
  ["grow", [26, "cause", -0.3], 0.3, 0],
  ["lyre-day", [27], 0.25, 0],
  ["creak", [29, "and", -0.2], 0.2, 0],
  ["stars", [30], 0.3, 0],
  ["stars", [31], 0.25, 0],
  ["light", [32], 0.25, 0],
  ["thunder-far", [33], 0.3, 0],
  ["thunder", [34], 0.4, 0],
  ["thunder-far", [34, "and", -0.2], 0.3, 0],
  ["gust", [35], 0.35, 0],
  ["thunder-far", [36, "or", -0.3], 0.25, 0],
  ["lyre-dark", [38], 0.25, 0],
  ["caw", [40], 0.3, 0.3],
  ["caw", [40, "when", -0.3], 0.3, -0.2],
  ["wings", [40, "they", -0.2], 0.25, 0],
  ["lyre-end", [40, null, 0.8], 0.9, 0],
];

export const JOB_38: Story = {
  folder: "job-38",
  cover: "02-answered",
  lines,
  tones: TONES,
  god: TONES.word,
  scenes: SCENES,
  hold: HOLD,
  after: AFTER,
  beds: BEDS,
  sounds: SOUNDS,
};
