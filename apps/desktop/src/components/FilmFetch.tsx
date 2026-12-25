import { filmAt, filmsIn } from "../film";
import { fetchSize, onDevice, useKept } from "../film/kept";
import { chapterBook } from "../navigation";
import { fetchAndWatch, watch } from "../speech";
import { useReader } from "../store";
import { Cover } from "./FilmShelf";
import { Modal } from "./Modal";

/**
 * Asks before a film that did not come with the app is fetched: what it weighs and that it is
 * fetched once. Then how far it has come, and, where it could not be fetched, why, with a way to
 * try again where that can help. Nothing is fetched before the reader's press.
 */
export function FilmFetch() {
  const asked = useKept((state) => state.asked);
  const library = useReader((state) => state.library);
  const film = asked === null || library.status !== "ready" ? null : filmAt(library.info.id, asked);
  const kept = useKept((state) => state.films.find(({ id }) => id === film?.folder));
  const progress = useKept((state) => (film === null ? undefined : state.progress[film.folder]));
  const problem = useKept((state) => (film === null ? undefined : state.problems[film.folder]));
  if (asked === null || film === null || library.status !== "ready") return null;

  const { ask, cancel } = useKept.getState();
  const showing = filmsIn(library.info.id).find(
    ({ book, chapter }) => book === asked.book && chapter === asked.chapter,
  );
  const name = `${chapterBook(library.books, asked.book)} ${asked.chapter}`;
  const close = () => {
    if (progress !== undefined) cancel(film.folder);
    ask(null);
  };
  const go = () => {
    // Fetched meanwhile, as from another window: it is only begun.
    if (onDevice(film)) {
      ask(null);
      void watch(asked);
    } else void fetchAndWatch(asked, film);
  };
  const percent = Math.round((progress ?? 0) * 100);

  return (
    <Modal label="Fetch the film" className="heard-window film-fetch" onClose={close}>
      <h2 className="heard-title">{name} as a film</h2>
      {showing === undefined ? null : <Cover film={showing} />}
      {progress !== undefined ? (
        <>
          <p className="settings-words">Fetching the film. It begins as soon as it is here.</p>
          <div
            role="progressbar"
            aria-label={`Fetching ${name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1 overflow-hidden rounded-full bg-hover"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${percent}%` }}
            />
          </div>
        </>
      ) : problem !== undefined ? (
        <p role="alert" className="settings-words">
          {problem.message}
        </p>
      ) : (
        <p className="settings-words">
          This film is not on this device yet. Its drawings
          {kept === undefined ? "" : `, ${fetchSize(kept.size)},`} are fetched once from Sinai’s
          site and kept here. After that it plays without the internet.
        </p>
      )}
      <div className="heard-answers">
        <button type="button" className="setting-button" onClick={close}>
          {progress !== undefined ? "Cancel" : problem?.again === false ? "Close" : "Not now"}
        </button>
        {progress !== undefined || problem?.again === false ? null : (
          <button type="button" className="sync-primary" onClick={go}>
            {problem === undefined ? "Fetch and watch" : "Try again"}
          </button>
        )}
      </div>
    </Modal>
  );
}
