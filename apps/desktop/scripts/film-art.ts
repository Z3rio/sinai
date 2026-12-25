// Which of the films' drawings (src/film/art) come with the app. The Vite config uses it, and a
// test asks it what a built app has.
import { readdirSync, readFileSync } from "node:fs";
import type { Plugin } from "vite";

/**
 * The films that come with the app whole: one each from the Law, the poetry and the Gospels. Of
 * every other film the cover comes with it, to offer the film by, and the rest of its drawings
 * are fetched from Sinai's site the first time it is watched (`src/film/kept.ts`). So a film
 * added to `src/film` is fetched unless it is named here.
 */
export const FILMS_IN_APP = ["genesis-1", "psalm-23", "luke-2"];

const FILMS = `${import.meta.dirname}/../src/film/`;

/**
 * Every drawing there is: its film's folder, and its file as `drawingFile` gives it. In the order
 * of their names on every computer, so one build is like another.
 */
const drawings = (films: string) =>
  readdirSync(`${films}art`)
    .sort()
    .flatMap((folder) =>
      readdirSync(`${films}art/${folder}`)
        .filter((name) => name.endsWith(".webp"))
        .sort()
        .map((name) => ({ folder, file: `art/${folder}/${name}` })),
    );

/** The drawing that stands for each film on Watch, as its story names it (`folder` and `cover`). */
const covers = (films: string) =>
  readdirSync(films)
    .filter((name) => name.endsWith(".ts"))
    .flatMap((name) => {
      const story = readFileSync(`${films}${name}`, "utf8");
      const folder = /^ *folder: "([^"]+)"/m.exec(story)?.[1];
      const cover = /^ *cover: "([^"]+)"/m.exec(story)?.[1];
      if (folder === undefined || cover === undefined) return [];
      return [`art/${cover.includes("/") ? cover : `${folder}/${cover}`}.webp`];
    });

/**
 * The drawings in the app, by their files: all of them (`all`), or what a built app has, the
 * films named above and every film's cover. `films` is the folder the stories and `art` are in.
 */
export function drawingsInApp(all = false, films = FILMS): string[] {
  const shown = new Set(all ? [] : covers(films));
  return drawings(films)
    .filter(({ folder, file }) => all || FILMS_IN_APP.includes(folder) || shown.has(file))
    .map(({ file }) => file);
}

/**
 * A film's drawings as `virtual:film-art`: where each one that is in the app is, by its file. A
 * built app, and the tests, have what `drawingsInApp` says. While Sinai is worked on (`all`:
 * `pnpm dev`) every drawing is there, so a film being made is watched at once, before its drawings
 * are on the site; `FILMS=app pnpm dev` leaves out what a built app does.
 */
export function filmArt(all: boolean): Plugin {
  const [asked, id] = ["virtual:film-art", "\0virtual:film-art"];
  return {
    name: "sinai-film-art",
    resolveId: (source) => (source === asked ? id : undefined),
    load(loaded) {
      if (loaded !== id) return;
      const files = drawingsInApp(all);
      const imports = files.map(
        (file, at) => `import a${at} from ${JSON.stringify(`${FILMS}${file}?url`)};`,
      );
      const named = files.map((file, at) => `${JSON.stringify(file)}: a${at}`);
      return `${imports.join("\n")}\nexport default { ${named.join(", ")} };`;
    },
  };
}
