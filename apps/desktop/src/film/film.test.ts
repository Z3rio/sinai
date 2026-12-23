import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Line } from "../lines";
import { drawingsNear, frameAt, lay, level, lineAt } from "./film";
import { GENESIS_3 } from "./genesis-3";
import { filmFor } from "./index";

const film = lay(GENESIS_3);
const here = (path: string) => existsSync(`${import.meta.dirname}/${path}`);
const lines: Line[] = GENESIS_3.lines.map(({ text, verse, who }) => ({
  verse,
  text,
  shown: text,
  who: who === null ? null : { name: who, voice: "x" },
}));

describe("a film", () => {
  it("hangs its pictures and sounds on words that are there, in order", () => {
    // `lay` throws at a word that is not in its line.
    const starts = film.scenes.map(({ start }) => start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(film.lines[0]?.at).toBeGreaterThan(5);
    expect(film.total).toBeGreaterThan(film.lines.at(-1)?.at ?? 0);
  });

  it("has every drawing and sound it asks for", () => {
    for (const { start } of film.scenes) {
      for (const name of drawingsNear(film, start)) {
        expect(here(`art/${film.folder}/${name}.webp`), name).toBe(true);
      }
    }
    for (const { name } of [...film.sounds, ...film.beds]) {
      expect(here(`sound/${name}.mp3`), name).toBe(true);
    }
  });

  it("prints one picture over the next, and ends in the dark", () => {
    const second = film.scenes[1]?.start ?? 0;
    expect(frameAt(film, second + 0.5, 0).b?.art).toBe(film.scenes[1]?.art);
    expect(frameAt(film, second + 3, 0).b).toBeNull();
    const { tone } = frameAt(film, film.total, 0);
    for (const [i, part] of tone.paper.entries()) expect(part).toBeCloseTo(tone.ink[i] ?? 1);
  });

  it("stands still for a reader who wants less motion", () => {
    const [from, to] = [(film.scenes[1]?.start ?? 0) + 2, (film.scenes[1]?.end ?? 0) - 0.1];
    expect(frameAt(film, from, 0).a.cam).not.toEqual(frameAt(film, to, 0).a.cam);
    expect(frameAt(film, from, 0, true).a.cam).toEqual(frameAt(film, to, 0, true).a.cam);
  });

  it("makes room for whoever speaks", () => {
    const first = film.lines[0];
    expect(level(film.duck, 1)).toBe(1);
    expect(level(film.duck, (first?.at ?? 0) + 1)).toBe(0.35);
    expect(lineAt(film, 1).said).toBe(false);
    expect(lineAt(film, (first?.at ?? 0) + 1)).toEqual({ index: 0, said: true });
  });

  it("is only for the chapter and the words it was made for", () => {
    const place = { book: "GEN", chapter: 3 };
    expect(filmFor("kjv", place, lines)).not.toBeNull();
    expect(filmFor("bsb", place, lines)).toBeNull();
    expect(filmFor("kjv", { book: "GEN", chapter: 4 }, lines)).toBeNull();
    expect(filmFor("kjv", place, lines.slice(1))).toBeNull();
  });
});
