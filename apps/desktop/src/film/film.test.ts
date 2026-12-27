import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { drawingsInApp } from "../../scripts/film-art.ts";
import type { Line } from "../lines";
import { EXODUS_3 } from "./exodus-3";
import { drawingFile, drawingsNear, frameAt, lay, level, lineAt } from "./film";
import { GENESIS_1 } from "./genesis-1";
import { GENESIS_3 } from "./genesis-3";
import { filmFor, filmsIn, STORIES } from "./index";
import { drawingUrl, toFetch } from "./kept";
import { LUKE_2 } from "./luke-2";
import { PSALM_23 } from "./psalm-23";

const film = lay(GENESIS_3);
const films = Object.entries(STORIES).map(
  ([name, story]) => [name, story ? lay(story) : film] as const,
);
const here = (path: string) => existsSync(`${import.meta.dirname}/${path}`);
const lines: Line[] = GENESIS_3.lines.map(({ text, verse, who }) => ({
  verse,
  text,
  shown: text,
  who: who === null ? null : { name: who, voice: "x" },
}));

describe("a film", () => {
  it.each(films)("of %s hangs its pictures and sounds on words that are there", (_, film) => {
    // `lay` throws at a word that is not in its line.
    expect(film.lines[0]?.at).toBeGreaterThan(5);
    expect(film.total).toBeGreaterThan(film.lines.at(-1)?.at ?? 0);
    // One after another, and each stays until it is all there: the next begins from it whole.
    for (const { art, start, end, cut } of film.scenes) {
      expect(end - start, art).toBeGreaterThanOrEqual(cut === undefined ? 1.7 : 2);
    }
  });

  it.each(films)("of %s has every drawing and sound it asks for", (_, film) => {
    for (const { start } of film.scenes) {
      for (const name of drawingsNear(film, start)) {
        expect(here(drawingFile(film, name)), name).toBe(true);
      }
    }
    for (const { name } of [...film.sounds, ...film.beds]) {
      expect(here(`sound/${name}.mp3`), name).toBe(true);
    }
  });

  it("is offered with how long it is and a picture of its own, in its own translation only", () => {
    const offered = filmsIn("kjv");
    expect(offered).toHaveLength(films.length);
    expect(offered[2]).toMatchObject({ book: "GEN", chapter: 3, minutes: 5 });
    for (const story of Object.values(STORIES)) {
      expect(story?.scenes.some(({ art }) => art === story.cover)).toBe(true);
    }
    expect(filmsIn("bsb")).toEqual([]);
  });

  it("comes with the app whole, or with its cover alone and the rest to fetch", () => {
    // Three films need nothing but the app: they are watched with no network at all.
    for (const story of [GENESIS_1, PSALM_23, LUKE_2]) expect(toFetch(lay(story))).toEqual([]);
    // Every film's cover is read out of its story, and comes with the app to offer it by.
    for (const story of Object.values(STORIES)) {
      expect(story && drawingUrl(drawingFile(story, story.cover)), story?.folder).toBeDefined();
    }
    // Every other film has drawings of its own to fetch, and its cover is not among them.
    const fetched = films.filter(([, film]) => toFetch(film).length > 0);
    expect(fetched).toHaveLength(films.length - 3);
    expect(toFetch(film)).toContain("genesis-3/01-garden");
    expect(toFetch(film)).not.toContain(`genesis-3/${GENESIS_3.cover}`);
  });

  it("is taken in when it is new, with no list to write it into", () => {
    // A made-up film beside one that comes with the app: a story that names its folder and its
    // cover as the stories do, and its drawings.
    const made = `${mkdtempSync(`${tmpdir()}/sinai-film-`)}/`;
    writeFileSync(
      `${made}made-up.ts`,
      'export const MADE_UP: Story = {\n  folder: "made-up",\n  cover: "02-cover",\n};\n',
    );
    for (const folder of ["made-up", "genesis-1"])
      mkdirSync(`${made}art/${folder}`, { recursive: true });
    for (const drawing of ["made-up/01-first", "made-up/02-cover", "genesis-1/02-light"]) {
      writeFileSync(`${made}art/${drawing}.webp`, drawing);
    }
    // A built app has its cover, to offer it by, and leaves the rest to be fetched.
    expect(drawingsInApp(false, made)).toEqual([
      "art/genesis-1/02-light.webp",
      "art/made-up/02-cover.webp",
    ]);
    // While Sinai is worked on it is all there, before any of it is on the site.
    expect(drawingsInApp(true, made)).toEqual([
      "art/genesis-1/02-light.webp",
      "art/made-up/01-first.webp",
      "art/made-up/02-cover.webp",
    ]);
    // And the films there are: what a built app has is what this test runs with.
    expect(drawingsInApp().every((file) => drawingUrl(file) !== undefined)).toBe(true);
    expect(
      drawingsInApp(true).filter((file) => drawingUrl(file) === undefined).length,
    ).toBeGreaterThan(200);
    rmSync(made, { recursive: true, force: true });
  });

  it("turns a night’s stars, but not for a reader who wants less motion", () => {
    const first = lay(GENESIS_1);
    const night = first.scenes.find(({ stars }) => stars !== undefined);
    const at = (night?.start ?? 0) + 6;
    expect(frameAt(first, at, 0).a.turned).toBeCloseTo(6 * (night?.stars?.[2] ?? 0), 1);
    expect(frameAt(first, at, 0, true).a.turned).toBe(0);
  });

  it("prints one picture over the next, and ends in the dark", () => {
    const second = film.scenes[1]?.start ?? 0;
    expect(frameAt(film, second + 0.5, 0).b?.art).toBe(film.scenes[1]?.art);
    expect(frameAt(film, second + 3, 0).b).toBeNull();
    const { tone } = frameAt(film, film.total, 0);
    for (const [i, part] of tone.paper.entries()) expect(part).toBeCloseTo(tone.ink[i] ?? 1);
  });

  it("keeps the colours of what God tells of while he speaks", () => {
    const exodus = lay(EXODUS_3);
    const paper = (index: number, glow: number) =>
      frameAt(exodus, (exodus.scenes[index]?.end ?? 0) - 0.1, glow).tone.paper;
    // The bush turns to light; Egypt, seen after more of Egypt, stays as it is.
    const bush = exodus.scenes.findIndex(({ told, round }) => !told && round);
    const egypt = exodus.scenes.findIndex(
      ({ told, tone }, at) => told && tone === "egypt" && exodus.scenes[at - 1]?.told,
    );
    expect(paper(bush, 1)).not.toEqual(paper(bush, 0));
    expect(paper(egypt, 1)).toEqual(paper(egypt, 0));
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
    expect(filmFor("kjv", { book: "GEN", chapter: 5 }, lines)).toBeNull();
    expect(filmFor("kjv", place, lines.slice(1))).toBeNull();
  });
});
