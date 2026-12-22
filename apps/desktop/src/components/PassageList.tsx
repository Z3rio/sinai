import { useMemo, useState } from "react";
import { excerptKey, useExcerpts } from "../excerpts";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import type { Book, Place, Reference } from "../types";
import { placeOf, referenceName } from "./CommentaryPane";
import { excerptOf } from "./CrossReferencePane";
import { sectionColour } from "./HomePage";

/** How many passages are shown at first, and how many more a press shows. */
const FIRST = 10;
const MORE = 20;
/** How many verses of a long passage are quoted. */
const QUOTED = 4;

export interface PassageListProps {
  passages: readonly Reference[];
  /** The books of the translation being read, to name passages with. */
  books: readonly Book[];
  /** Goes to a passage: called when one is pressed. */
  onGo: (target: Place) => void;
  /** The place being read, to mark the passage it is in. */
  here?: Place | undefined;
}

/**
 * Passages to go to, each with its words in the translation being read: its name in the colour
 * of its part of the Bible, over the text. The whole of a row goes there. Draw it with a key
 * that says what the passages are of, so another list starts from its top.
 */
export function PassageList({ passages, books, onGo, here }: PassageListProps) {
  const [count, setCount] = useState(FIRST);
  const translation = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : "",
  );
  const shown = useMemo(
    () =>
      passages.slice(0, count).map((to) => {
        const whole = excerptOf(to);
        const from = whole.from ?? 1;
        const quoted = { ...whole, to: Math.min(whole.to ?? from, from + QUOTED - 1) };
        const cut = to.end_chapter !== to.chapter || to.end_verse > quoted.to;
        return { to, quoted, cut };
      }),
    [passages, count],
  );
  const quotes = useMemo(() => shown.map(({ quoted }) => quoted), [shown]);
  const texts = useExcerpts(quotes, translation);
  const more = passages.length - shown.length;
  return (
    <>
      <ul className="passages">
        {shown.map(({ to, quoted, cut }) => {
          const text = texts.get(excerptKey(quoted));
          const current = here !== undefined && isIn(here, to);
          return (
            <li key={referenceName(to, [])}>
              <button
                type="button"
                className="passage tint"
                style={sectionColour(sectionOf({ code: to.book }))}
                aria-current={current ? "location" : undefined}
                onClick={() => onGo(placeOf(to))}
              >
                <span className="passage-name">{referenceName(to, books)}</span>{" "}
                <span className="passage-words">
                  {text}
                  {cut && text !== undefined ? " …" : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {more > 0 ? (
        <button type="button" className="pane-more" onClick={() => setCount((was) => was + MORE)}>
          Show {Math.min(more, MORE)} more
          <span className="pane-more-rest">
            {shown.length} of {passages.length}
          </span>
        </button>
      ) : null}
    </>
  );
}

const isIn = (place: Place, { book, chapter, verse, end_chapter, end_verse }: Reference) =>
  place.book === book &&
  place.chapter === chapter &&
  place.verse !== undefined &&
  place.verse >= verse &&
  (end_chapter !== chapter || place.verse <= end_verse);
