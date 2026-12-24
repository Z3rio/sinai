import { useId } from "react";
import { filmsIn, type Showing } from "../film";
import { useNaturalVoices } from "../naturalVoices";
import { chapterBook } from "../navigation";
import { pickReader, useSpeech, watch } from "../speech";
import { useReader } from "../store";
import type { Book } from "../types";
import { drawingUrl } from "./Film";

const NONE: readonly Showing[] = [];

/** The films that can be watched now: of the translation being read, if a natural voice reads it. */
export function useFilms(): readonly Showing[] {
  const info = useReader((state) => (state.library.status === "ready" ? state.library.info : null));
  const packs = useNaturalVoices((state) => state.packs);
  const voices = useSpeech((state) => state.deviceVoices);
  const saved = useSpeech((state) => (info === null ? undefined : state.voices[info.language]));
  if (info === null) return NONE;
  return pickReader(voices, packs, info.language, saved)?.kind === "natural"
    ? filmsIn(info.id)
    : NONE;
}

/** The chapters of a book that can be watched. */
export const useFilmed = (book: string): ReadonlySet<number> =>
  new Set(
    useFilms()
      .filter((film) => film.book === book)
      .map(({ chapter }) => chapter),
  );

/** One drawing of a film in the colours of its scene, standing still. */
function Cover({ film: { cover, tone } }: { film: Showing }) {
  const id = useId();
  // The drawing holds where the two inks go, in red and in green (`press.ts`).
  const values = [0, 1, 2].map((part) => {
    const [paper, ink, ember] = [tone.paper[part] ?? 0, tone.ink[part] ?? 0, tone.ember[part] ?? 0];
    return `${ink - paper} ${ember - paper} 0 0 ${paper}`;
  });
  return (
    <svg viewBox="0 0 3 2" className="film-cover" aria-hidden="true">
      <filter id={id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
        <feColorMatrix values={`${values.join(" ")} 0 0 0 1 0`} />
      </filter>
      <image
        href={drawingUrl(cover)}
        width="3"
        height="2"
        preserveAspectRatio="xMidYMid slice"
        filter={`url(#${id})`}
      />
    </svg>
  );
}

/** On home: the chapters that can be watched, each begun by a press. */
export function FilmShelf({ books }: { books: readonly Book[] }) {
  const films = useFilms();
  if (films.length === 0) return null;
  return (
    <section aria-labelledby="home-films" className="home-panel home-films">
      <h2 id="home-films" className="home-heading">
        Chapters to watch
        <span className="home-count">{films.length}</span>
      </h2>
      <ul>
        {films.map((film) => (
          <li key={`${film.book} ${film.chapter}`}>
            <button type="button" className="film-card" onClick={() => void watch(film)}>
              <Cover film={film} />
              <span className="film-card-name">
                {chapterBook(books, film.book)} {film.chapter}
              </span>
              <span className="film-card-time">{film.minutes} min</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
