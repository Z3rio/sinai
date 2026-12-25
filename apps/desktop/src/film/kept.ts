// Where a film's drawings are. A few films come with the app, with the cover of every other; the
// drawings of the rest are fetched from Sinai's own site the first time one is watched, at a press
// of the reader's and never by itself, and are kept on the device from then on. The shell fetches,
// checks and keeps them (`src-tauri/src/films.rs`); this knows which films are here, and how far a
// fetch has come.

import ART from "virtual:film-art";
import { create } from "zustand";
import { cancelFilmFetch, fetchFilm, filmDrawing, keptFilms, removeFilms } from "../api";
import type { FilmProblem, KeptFilm, Location } from "../types";
import { drawingFile, drawingsIn, type Film, lay } from "./film";
import { STORIES } from "./index";

/**
 * Where a drawing that came with the app is found, by its file (`drawingFile`). Three films come
 * whole, and of every other film its cover, to offer it by: `scripts/film-art.ts` says which, and
 * needs no telling of a new film. While Sinai is worked on (`pnpm dev`) every drawing is here.
 */
export const drawingUrl = (file: string): string | undefined => ART[file];

/** A drawing as the shell names it, with its folder and without the rest: `jonah-1/19-belly`. */
const artOf = (file: string) => file.slice("art/".length, -".webp".length);

const fetched = new WeakMap<Film, readonly string[]>();

/** The drawings of a film that did not come with the app, as the shell names them. */
export function toFetch(film: Film): readonly string[] {
  let arts = fetched.get(film);
  if (arts === undefined) {
    arts = drawingsIn(film)
      .filter((file) => drawingUrl(file) === undefined)
      .map(artOf);
    fetched.set(film, arts);
  }
  return arts;
}

let made: Record<string, readonly string[]> | undefined;

/**
 * What each film is made of beyond what came with the app, by its folder. The shell is told with
 * every question: it knows each drawing's checksum (`src-tauri/build.rs`), and no film.
 */
function madeOf(): Record<string, readonly string[]> {
  made ??= Object.fromEntries(
    Object.values(STORIES).flatMap((story) => {
      const arts = story === undefined ? [] : toFetch(lay(story));
      return story === undefined || arts.length === 0 ? [] : [[story.folder, arts] as const];
    }),
  );
  return made;
}

/** One drawing of a film, as its file: out of the app, or out of what was fetched. */
export async function drawing(film: Film, name: string): Promise<Blob> {
  const file = drawingFile(film, name);
  const here = drawingUrl(file);
  return here === undefined
    ? new Blob([await filmDrawing(film.folder, artOf(file))])
    : (await fetch(here)).blob();
}

/** `about 3 MB`. */
export const fetchSize = (bytes: number) =>
  `about ${Math.max(1, Math.round(bytes / 1_000_000))} MB`;

interface KeptState {
  /** The films that are fetched: what each weighs, and whether it is on this device. */
  films: KeptFilm[];
  /** How far each fetch under way has come, from 0 to 1. */
  progress: Record<string, number>;
  /** Why the last fetch of a film failed. */
  problems: Record<string, FilmProblem>;
  /** The chapter whose film the reader is asked about fetching. */
  asked: Location | null;
  /** Asks the app which films are on this device. */
  load: () => Promise<void>;
  /**
   * Asks the reader about fetching a chapter's film; null takes the question away. Either way
   * what went wrong before is forgotten, so a film can always be asked for again.
   */
  ask: (place: Location | null) => void;
  /** Fetches a film. True once it is on the device. */
  fetch: (id: string) => Promise<boolean>;
  cancel: (id: string) => void;
  /** Takes every fetched film off the device. */
  remove: () => Promise<void>;
}

const without = <T>(record: Record<string, T>, key: string) => {
  const { [key]: _gone, ...rest } = record;
  return rest;
};

const problemOf = (error: unknown): FilmProblem =>
  typeof error === "object" && error !== null && "message" in error
    ? { message: String(error.message), again: !("again" in error) || error.again !== false }
    : { message: String(error), again: true };

export const useKept = create<KeptState>()((set, get) => ({
  films: [],
  progress: {},
  problems: {},
  asked: null,

  async load() {
    try {
      const films = await keptFilms(madeOf());
      set({ films: Array.isArray(films) ? films : [] });
    } catch {
      // Without the list, only the films that came with the app are watched.
      set({ films: [] });
    }
  },

  ask: (asked) => set({ asked, problems: {} }),

  async fetch(id) {
    if (id in get().progress) return false;
    set((state) => ({
      progress: { ...state.progress, [id]: 0 },
      problems: without(state.problems, id),
    }));
    try {
      const films = await fetchFilm(id, madeOf(), ({ received, total }) => {
        if (!(id in get().progress)) return;
        set((state) => ({
          progress: { ...state.progress, [id]: total > 0 ? Math.min(1, received / total) : 0 },
        }));
      });
      set((state) => ({ films, progress: without(state.progress, id) }));
      return films.some((film) => film.id === id && film.kept);
    } catch (error) {
      const cancelled = get().progress[id] === undefined;
      set((state) => ({
        progress: without(state.progress, id),
        problems: cancelled ? state.problems : { ...state.problems, [id]: problemOf(error) },
      }));
      return false;
    }
  },

  cancel(id) {
    // Forgotten at once, so the progress goes; the fetch then ends with an error that is not shown.
    set((state) => ({ progress: without(state.progress, id) }));
    void cancelFilmFetch(id).catch(() => {});
  },

  async remove() {
    try {
      set({ films: await removeFilms(madeOf()), problems: {} });
    } catch {
      // What is still there is still listed.
      await get().load();
    }
  },
}));

const keptIn = (films: readonly KeptFilm[], film: Film) =>
  toFetch(film).length === 0 || films.some(({ id, kept }) => kept && id === film.folder);

/** Whether a film can be watched now: it came with the app, or has been fetched. */
export const onDevice = (film: Film): boolean => keptIn(useKept.getState().films, film);

/** The same, kept up to date for a view. */
export const useOnDevice = (film: Film | null): boolean =>
  useKept((state) => film !== null && keptIn(state.films, film));

/** For tests: the films `kept` (by folder) are on the device, and nothing else is going on. */
export function resetKept(kept: readonly string[] = []): void {
  useKept.setState({
    films: kept.map((id) => ({ id, size: 1, kept: true })),
    progress: {},
    problems: {},
    asked: null,
  });
}
