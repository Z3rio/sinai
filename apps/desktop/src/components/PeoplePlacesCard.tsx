import { ArrowLeft, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { personOrPlace } from "../api";
import { chapterBook } from "../navigation";
import { RELATIONS } from "../people";
import { translationId, useReader } from "../store";
import type { MapPoint, PersonOrPlace, VerseRef } from "../types";
import { BibleMap } from "./BibleMap";

type Loaded =
  | { status: "loading"; id: string }
  | { status: "ready"; id: string; found: PersonOrPlace }
  | { status: "error"; id: string };

/** Where a place is today, or that its site is not known, when there is more to say than its name. */
function whereToday(point: MapPoint): string | null {
  if (point.near !== undefined) return `Its site is not known; shown at ${point.near}, nearby.`;
  return point.site === undefined ? null : `Today: ${point.site}`;
}

/** `Genesis 30:24`, with the book's name in the translation being read where it is known. */
function useReferenceLabel(): (at: VerseRef) => string {
  const books = useReader((state) =>
    state.library.status === "ready" ? state.library.books : null,
  );
  return (at) => `${chapterBook(books ?? [], at.book)} ${at.chapter}:${at.verse}`;
}

/**
 * Who a person was or what a place is: what the name means, Easton's description, family, a
 * small map, and where else the Bible names them. It loads what it shows itself, and a relative
 * opens in the same card, with a way back.
 */
export function PeoplePlacesCard({
  id,
  onGo,
  onClose,
  map = true,
}: {
  id: string;
  /** A verse was picked to go to. */
  onGo: (at: VerseRef) => void;
  onClose?: () => void;
  /** Whether to draw the small map of a place: not on the map pane, which is one. */
  map?: boolean;
}) {
  const [trail, setTrail] = useState<string[]>([id]);
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading", id });
  const label = useReferenceLabel();
  const current = trail[trail.length - 1] ?? id;
  const translation = useReader(translationId);

  // The button pressed goes away with what the card showed, so the card itself has the focus.
  const body = useRef<HTMLDivElement>(null);
  const turn = (to: (now: string[]) => string[]) => {
    setTrail(to);
    body.current?.focus({ preventScroll: true });
  };

  // A new name tapped starts the card afresh.
  useEffect(() => setTrail([id]), [id]);

  useEffect(() => {
    let live = true;
    setLoaded({ status: "loading", id: current });
    personOrPlace(current, translation).then(
      (found) => {
        if (live)
          setLoaded(
            found ? { status: "ready", id: current, found } : { status: "error", id: current },
          );
      },
      () => {
        if (live) setLoaded({ status: "error", id: current });
      },
    );
    return () => {
      live = false;
    };
  }, [current, translation]);

  const back =
    trail.length > 1 ? (
      <button
        type="button"
        className="name-card-icon"
        aria-label="Back"
        onClick={() => turn((now) => now.slice(0, -1))}
      >
        <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    ) : null;
  const close =
    onClose === undefined ? null : (
      <button type="button" className="name-card-icon" aria-label="Close" onClick={onClose}>
        <X size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    );

  if (loaded.status !== "ready" || loaded.id !== current) {
    return (
      <div
        ref={body}
        tabIndex={-1}
        className="name-card-body"
        aria-busy={loaded.status === "loading"}
      >
        <div className="name-card-head">
          {back}
          <p className="name-card-status">
            {loaded.status === "error" ? "This could not be found." : "Looking it up…"}
          </p>
          {close}
        </div>
      </div>
    );
  }

  const { found } = loaded;
  const point = found.point;
  const more = found.verses - found.samples.length;
  return (
    <div ref={body} tabIndex={-1} className="name-card-body">
      <div className="name-card-head">
        {back}
        <div className="name-card-title">
          <h3 className="name-card-name">{found.name}</h3>
          <p className="name-card-kind">
            {found.kind === "person" ? "Person" : "Place"}
            {found.summary === null ? null : <> · {found.summary}</>}
          </p>
        </div>
        {close}
      </div>

      {found.meaning === null ? null : (
        <p className="name-card-meaning">
          The name means <q>{found.meaning}</q>
          <span className="name-card-credit"> (Hitchcock)</span>
        </p>
      )}

      {point === null ? null : map ? (
        <figure className="name-card-figure">
          <BibleMap longitude={point.longitude} latitude={point.latitude} label={found.name} />
          {whereToday(point) === null ? null : (
            <figcaption className="name-card-caption">{whereToday(point)}</figcaption>
          )}
        </figure>
      ) : whereToday(point) === null ? null : (
        <p className="name-card-caption">{whereToday(point)}</p>
      )}

      {found.description === null ? null : (
        <p className="name-card-description">
          {found.description}
          <span className="name-card-credit"> (Easton)</span>
        </p>
      )}

      {found.relatives.length === 0 ? null : (
        <dl className="name-card-family">
          {RELATIONS.map(({ relation, one, many }) => {
            const these = found.relatives.filter((relative) => relative.relation === relation);
            if (these.length === 0) return null;
            return (
              <div key={relation} className="name-card-row">
                <dt>{these.length === 1 ? one : many}</dt>
                <dd>
                  {these.map((relative, index) => (
                    <span key={relative.id}>
                      {index > 0 ? ", " : null}
                      <button
                        type="button"
                        className="name-card-link"
                        onClick={() => turn((now) => [...now, relative.id])}
                      >
                        {relative.name}
                      </button>
                    </span>
                  ))}
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      {found.samples.length === 0 ? null : (
        <div className="name-card-verses">
          <p className="name-card-kind">
            {found.verses === 1 ? "Named in one verse" : `Named in ${found.verses} verses`}
          </p>
          <ul>
            {found.samples.map((at) => (
              <li key={`${at.book} ${at.chapter} ${at.verse}`}>
                <button type="button" className="name-card-link" onClick={() => onGo(at)}>
                  {label(at)}
                </button>
              </li>
            ))}
            {more > 0 ? <li className="name-card-more">and {more} more</li> : null}
          </ul>
        </div>
      )}

      <p className="name-card-sources">
        {found.kind === "place"
          ? "From STEP Bible and OpenBible.info; map from Natural Earth"
          : "From STEP Bible"}
      </p>
    </div>
  );
}
