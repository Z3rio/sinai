// A chapter as a film: linocuts that move while the chapter is read aloud. A film is laid out once,
// in seconds, with the voices as they were measured when it was made; as it is read, the voice says
// where in it we are (`filmTime` in speech.ts), so it follows any device and any speed.

import type { Line } from "../lines";
import type { Location } from "../types";
import type { Shown, Tone } from "./press";

/** What a part of a picture does: sways, swells, burns, moves in the wind, falls as grains. */
export const [SWAY, SWELL, BURN, WIND, FALL] = [1, 2, 3, 4, 5];
/** How a picture gives way to the next, if not pressed over: inked over, or cut away to light. */
export const [INKED, LIGHT] = [1, 2];

/**
 * A moment: in seconds from the start, or in the words: a line, a word in it (null for its end)
 * and how many seconds after, or before.
 */
export type At =
  number | readonly [line: number] | readonly [line: number, word: string | null, more?: number];

/** From a moment on: another drawing, or several in turn, so many a second. */
export type Pose =
  readonly [at: At, art: string] | readonly [at: At, arts: readonly string[], speed: number];

/** A single sound: its name, when, how loud, and where from left (-1) to right (1). */
export type Single = readonly [name: string, at: At, loud: number, side: number];

export interface Scene extends Pick<Shown, "art" | "spots" | "rays" | "bits"> {
  at: At;
  tone: string;
  /** The camera's way: how far through the scene, x, y, and how near. */
  cam: readonly (readonly [number, number, number, number])[];
  cut?: number;
  poses?: readonly Pose[];
  /** Drawings that go round as long as the scene lasts. */
  round?: { arts: readonly string[]; speed: number };
  /** Who opens their mouth at each word, and that drawing. */
  speaks?: { who: string; art: string };
  /** It shows what God tells of, not where he speaks: it keeps its own colours while he does. */
  told?: true;
  /** The point the red block turns round, and from when. */
  spin?: readonly [x: number, y: number, at: At];
  /** The point the stars turn round, and how far in a second (a whole turn is 2π). */
  stars?: readonly [x: number, y: number, speed: number];
}

/** A line as it was measured: how long it is, when each word begins, and where it is divided. */
interface Measured {
  verse: number;
  who: string | null;
  text: string;
  dur: number;
  loud: number;
  t: readonly number[];
  parts: readonly number[];
}

export interface Story {
  /** Where its drawings are, in `art`. */
  folder: string;
  /** The drawing that stands for it among the others, as its scene has it. */
  cover: string;
  lines: readonly Measured[];
  tones: Record<string, Tone>;
  /** The colours while God speaks. */
  god: Tone;
  scenes: readonly Scene[];
  /** The quiet before a line, where it is not the usual. */
  hold: Record<number, number>;
  /** How long it goes on after the last word. */
  after: number;
  /** The sounds that lie under it all: how loud at each moment, faded in between. */
  beds: Record<string, readonly (readonly [At, number])[]>;
  sounds: readonly Single[];
}

type Keys = readonly (readonly [at: number, loud: number])[];

/** A story laid out on one line of time. */
export interface Film extends Pick<Story, "folder" | "tones" | "god" | "after"> {
  lines: readonly (Measured & { at: number; words: readonly string[] })[];
  scenes: readonly (Omit<Scene, "at" | "poses" | "spin"> & {
    start: number;
    end: number;
    poses: readonly (readonly [at: number, arts: readonly string[], speed: number])[];
    spin?: readonly [number, number, number];
  })[];
  beds: readonly { name: string; keys: Keys }[];
  sounds: readonly { name: string; at: number; loud: number; side: number }[];
  /** How far the sounds step back while someone speaks. */
  duck: Keys;
  total: number;
}

/** How loud the sounds are left under a voice. */
const DUCK = 0.35;

/** The file of a drawing, by its name; one of another film's is named with that film's folder. */
export const drawingFile = ({ folder }: Pick<Story, "folder">, name: string) =>
  `art/${name.includes("/") ? name : `${folder}/${name}`}.webp`;

export function lay(story: Story): Film {
  let time = 0;
  const lines = story.lines.map((line, index) => {
    time += story.hold[index] ?? (story.lines[index - 1]?.verse === line.verse ? 0.45 : 0.85);
    const at = time;
    time += line.dur;
    return { ...line, at, words: line.text.split(" ") };
  });
  const total = time + story.after;
  const when = (at: At): number => {
    if (typeof at === "number") return at;
    const [index, word, more = 0] = at;
    const line = lines[index];
    if (line === undefined) throw new Error(`The film has no line ${index}.`);
    if (word === undefined) return line.at;
    if (word === null) return Math.max(0, line.at + line.dur + more);
    const place = line.words.findIndex((one) => one.startsWith(word));
    if (place === -1) throw new Error(`No “${word}” in “${line.text}”.`);
    return Math.max(0, line.at + (line.t[place] ?? 0) + more);
  };

  const starts = story.scenes.map(({ at }) => when(at));
  const scenes = story.scenes.map(({ at: _, poses = [], spin, ...scene }, index) => ({
    ...scene,
    start: starts[index] ?? 0,
    end: starts[index + 1] ?? total,
    poses: poses.map(
      ([at, art, speed = 0]) => [when(at), typeof art === "string" ? [art] : art, speed] as const,
    ),
    ...(spin === undefined ? {} : { spin: [spin[0], spin[1], when(spin[2])] as const }),
  }));

  // The sounds step back before a line, and come up after it if there is time before the next.
  const duck: [number, number][] = [[0, 1]];
  for (const [index, line] of lines.entries()) {
    const [last, next] = [lines[index - 1], lines[index + 1]];
    const end = line.at + line.dur;
    if (last === undefined || line.at - last.at - last.dur > 1.5) {
      duck.push([line.at - 0.4, 1], [line.at - 0.05, DUCK]);
    }
    if (next === undefined || next.at - end > 1.5) duck.push([end + 0.1, DUCK], [end + 0.7, 1]);
  }

  return {
    folder: story.folder,
    tones: story.tones,
    god: story.god,
    after: story.after,
    lines,
    scenes,
    beds: Object.entries(story.beds).map(([name, keys]) => ({
      name,
      keys: keys.map(([at, loud]) => [when(at), loud] as const).sort(([a], [b]) => a - b),
    })),
    sounds: story.sounds
      .map(([name, at, loud, side]) => ({ name, at: when(at), loud, side }))
      .sort((a, b) => a.at - b.at),
    duck,
    total,
  };
}

/** How loud something is at `time`. */
export function level(keys: Keys, time: number): number {
  const next = keys.findIndex(([at]) => at > time);
  const [from, to] = [keys.at(next === -1 ? -1 : Math.max(0, next - 1)), keys[next]];
  if (from === undefined) return 0;
  if (to === undefined || time <= from[0]) return from[1];
  return from[1] + ((to[1] - from[1]) * (time - from[0])) / (to[0] - from[0]);
}

/** The last place in `list` that passes; -1 for none. */
export function lastIndex<T>(list: readonly T[], passes: (one: T) => boolean): number {
  let at = list.length - 1;
  while (at >= 0 && !passes(list[at] as T)) at--;
  return at;
}

const ease = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const blend = (a: Tone, b: Tone, x: number): Tone => {
  const colour = (from: readonly number[], to: readonly number[]) =>
    from.map((part, index) => lerp(part, to[index] ?? part, x));
  return {
    paper: colour(a.paper, b.paper),
    ink: colour(a.ink, b.ink),
    ember: colour(a.ember, b.ember),
    dusk: lerp(a.dusk, b.dusk, x),
  };
};

type LaidScene = Film["scenes"][number];

/** The drawing a scene stands at. */
function drawing(film: Film, scene: LaidScene, time: number): string {
  const { round, speaks, art } = scene;
  // Someone who speaks opens their mouth at each word.
  const line =
    speaks &&
    film.lines.find(({ who, at, dur }) => who === speaks.who && at <= time && time < at + dur);
  if (speaks !== undefined && line !== undefined) {
    const word = lastIndex(line.t, (begins) => line.at + begins <= time);
    const begins = line.t[word] ?? 0;
    const long = (line.t[word + 1] ?? line.dur) - begins;
    if (time - line.at - begins < Math.min(0.3, long * 0.6)) return speaks.art;
  }
  const pose = scene.poses[lastIndex(scene.poses, ([at]) => at <= time)];
  const [at, arts, speed] = pose ?? [scene.start, round?.arts ?? [art], round?.speed ?? 0];
  return arts[Math.floor(Math.max(0, time - at) * speed) % arts.length] ?? art;
}

function shown(film: Film, scene: LaidScene, time: number, calm: boolean): Shown {
  // The camera goes on under the change to the next picture.
  const x = calm
    ? 0.5
    : Math.min(1, Math.max(0, (time - scene.start) / (scene.end + 1.4 - scene.start)));
  const at = Math.max(
    0,
    lastIndex(scene.cam, ([from]) => from <= x),
  );
  const a = scene.cam[at] ?? [0, 0.5, 0.5, 1];
  const b = scene.cam[at + 1] ?? a;
  const part = b === a ? 0 : ease((x - a[0]) / (b[0] - a[0]));
  const { spin, stars, spots, rays, bits } = scene;
  const step = Math.floor(time * 12) / 12;
  return {
    art: drawing(film, scene, time),
    cam: [
      lerp(a[1], b[1], part),
      lerp(a[2], b[2], part),
      lerp(a[3], b[3], part),
      Math.min(1, x * 1.2),
    ],
    spots,
    rays,
    bits,
    spin: stars ? [stars[0], stars[1], 1] : spin && [spin[0], spin[1], 0],
    turned: calm
      ? 0
      : stars
        ? (step - scene.start) * stars[2]
        : spin
          ? // Slowly off, fast, and slowly to rest, in the steps of a film made by hand.
            ease(Math.min(1, Math.max(0, (step - spin[2]) / 15))) * Math.PI * 10
          : 0,
  };
}

const sceneAt = (film: Film, time: number) =>
  Math.max(
    0,
    lastIndex(film.scenes, ({ start }) => start <= time),
  );

/**
 * What is seen at `time`. `glow` (0 to 1) is how far God's light has come up; `calm` is for a reader
 * who wants less motion: one picture after another, each of them still.
 */
export function frameAt(film: Film, time: number, glow: number, calm = false) {
  const index = sceneAt(film, time);
  const scene = film.scenes[index] as LaidScene;
  const last = film.scenes[index - 1];
  const long = scene.cut === undefined ? 1.7 : 2;
  const mix =
    last !== undefined && time - scene.start < long ? ease((time - scene.start) / long) : 1;
  const own = film.tones[scene.tone] ?? film.god;
  let tone = last !== undefined && mix < 1 ? blend(film.tones[last.tone] ?? own, own, mix) : own;
  // The second colour stays: what it marks is the same whoever speaks. So does all of what he
  // tells of, and the light goes down or comes up as one such scene is printed over another.
  const lit = (one: LaidScene) => (one.told ? 0 : 1);
  const light = last === undefined ? lit(scene) : lit(last) + (lit(scene) - lit(last)) * mix;
  tone = blend(tone, { ...film.god, ember: tone.ember }, glow * 0.85 * light);
  // It ends in the dark.
  const end = (time - (film.total - 4)) / 4;
  if (end > 0) {
    const { ink } = tone;
    tone = blend(tone, { paper: ink, ink, ember: ink, dusk: 1 }, Math.min(1, end * 1.15));
  }
  const now = shown(film, scene, time, calm);
  return last !== undefined && mix < 1
    ? { a: shown(film, last, time, calm), b: now, mix, cut: scene.cut ?? 0, tone }
    : { a: now, b: null, mix, cut: 0, tone };
}

/** The drawings needed at `time` and soon after it. */
export function drawingsNear(film: Film, time: number): Set<string> {
  const index = sceneAt(film, time);
  return new Set(film.scenes.slice(Math.max(0, index - 1), index + 3).flatMap(drawingsOf));
}

/** The drawings a scene shows, by name. */
const drawingsOf = ({ art, poses, round, speaks }: Film["scenes"][number]) => [
  art,
  ...poses.flatMap(([, arts]) => arts),
  ...(round?.arts ?? []),
  ...(speaks === undefined ? [] : [speaks.art]),
];

/** Every drawing of a film, by its file (`drawingFile`). */
export const drawingsIn = (film: Film): string[] =>
  [...new Set(film.scenes.flatMap(drawingsOf))].map((name) => drawingFile(film, name));

/** The line being said at `time`, or last said; and whether it is said now, give or take a moment. */
export function lineAt(film: Film, time: number): { index: number; said: boolean } {
  const index = lastIndex(film.lines, ({ at }) => at <= time + 0.12);
  const [line, next] = [film.lines[index], film.lines[index + 1]];
  if (line === undefined) return { index: 0, said: false };
  const end = line.at + line.dur;
  const stays = next === undefined ? 1.6 : Math.min(1.1, next.at - end);
  return { index, said: time <= end + stays };
}

// ---------- The films there are ----------

const laid = new Map<string, Film>();

/** The film of a chapter as it is laid out, if there is one, whatever lines it is read in. */
export function filmAt(
  stories: Partial<Record<string, Story>>,
  translation: string,
  { book, chapter }: Location,
): Film | null {
  const key = `${translation} ${book} ${chapter}`;
  const story = stories[key];
  if (story === undefined) return null;
  let film = laid.get(key);
  if (film === undefined) {
    film = lay(story);
    laid.set(key, film);
  }
  return film;
}

/**
 * The film of a chapter, if there is one and `lines`, as they are to be read, are those it was
 * made for.
 */
export function filmOf(
  stories: Partial<Record<string, Story>>,
  translation: string,
  place: Location,
  lines: readonly Line[],
): Film | null {
  const film = filmAt(stories, translation, place);
  if (film === null) return null;
  const fits =
    film.lines.length === lines.length &&
    film.lines.every(({ words }, index) => lines[index]?.shown.split(" ").length === words.length);
  return fits ? film : null;
}
