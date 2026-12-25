import { Check, Download } from "lucide-react";
import { useEffect, useId } from "react";
import { filmsIn, type Showing } from "../film";
import { drawingUrl, useKept } from "../film/kept";
import { looked, useOffered } from "../film/seen";
import { useNaturalVoices } from "../naturalVoices";
import { chapterBook } from "../navigation";
import { sectionOf } from "../sections";
import { pickReader, useSpeech, watch } from "../speech";
import { useReader } from "../store";
import type { Book, Location } from "../types";
import { sectionColour } from "./HomePage";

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
export function Cover({ film: { cover, tone } }: { film: Showing }) {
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

/** Beside a film's length where it is not on this device yet: what there is to fetch. */
function ToFetch({ size }: { size: number | undefined }) {
  if (size === undefined) return null;
  return (
    <>
      {" · "}
      <Download size={11} strokeWidth={2} aria-hidden="true" className="film-card-fetch" />
      <span className="sr-only">to fetch: </span>
      {Math.max(1, Math.round(size / 1_000_000))} MB
    </>
  );
}

/**
 * On Watch: the chapters that can be watched, each begun by a press, the finished ones ticked and
 * the ones that have come since the reader last looked here saying so.
 */
export function FilmShelf({
  books,
  read,
}: {
  books: readonly Book[];
  /** The chapters marked read: read, heard or watched to the end. */
  read: readonly Location[];
}) {
  const films = useFilms();
  // What a film that is not on this device yet weighs: it is fetched at the first press.
  const fetched = useKept((state) => state.films);
  // The films that were not here at the reader's last look say so, for this visit.
  const offered = useOffered((state) => state.offered);
  useEffect(() => {
    if (films.length > 0) looked();
  }, [films.length]);
  if (films.length === 0) return null;
  const finished = new Set(read.map(({ book, chapter }) => `${book} ${chapter}`));
  const done = films.filter((film) => finished.has(`${film.book} ${film.chapter}`)).length;
  return (
    <section aria-labelledby="home-films" className="home-panel home-films">
      <h2 id="home-films" className="home-heading">
        Chapters to watch
        <span className="home-count">
          {done === 0 ? films.length : `${done} of ${films.length} finished`}
        </span>
      </h2>
      <ul>
        {films.map((film) => (
          <li
            key={`${film.book} ${film.chapter}`}
            className="tint"
            style={sectionColour(sectionOf({ code: film.book }))}
          >
            <button type="button" className="film-card" onClick={() => void watch(film)}>
              <Cover film={film} />
              {finished.has(`${film.book} ${film.chapter}`) ? (
                <span className="film-card-done today-check" data-done="">
                  <Check size={12} strokeWidth={2.75} aria-hidden="true" />
                  <span className="sr-only">Finished</span>
                </span>
              ) : null}
              <span className="film-card-name">
                {chapterBook(books, film.book)} {film.chapter}
              </span>
              {/* Read after the chapter, shown in the cover's corner. */}
              {offered.has(film.folder) ? null : <span className="film-card-new">New</span>}
              <span className="film-card-time">
                {film.minutes} min
                <ToFetch size={fetched.find(({ id, kept }) => !kept && id === film.folder)?.size} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
