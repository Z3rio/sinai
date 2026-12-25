import { useState } from "react";
import { namedInChapter, useChapterNames } from "../people";
import { translationId, useReader } from "../store";
import type { Location, VerseRef } from "../types";
import { PeoplePlacesCard } from "./PeoplePlacesCard";

/**
 * The people and places in the chapter being read, each once, with the verses that name them: a
 * pane beside the text. Picking one opens its card in the pane.
 */
export function PeoplePlacesPane({
  place,
  onGo,
}: {
  place: Location;
  onGo: (at: VerseRef) => void;
}) {
  const mentions = useChapterNames(place, useReader(translationId));
  const named = mentions === null ? null : namedInChapter(mentions);
  const [open, setOpen] = useState<{ chapter: string; id: string } | null>(null);
  const chapter = `${place.book} ${place.chapter}`;
  const opened = open?.chapter === chapter ? open.id : null;

  return (
    <section className="names-pane" aria-label="People and places in this chapter">
      <h2 className="names-pane-title">People and places in this chapter</h2>
      {named === null ? null : named.length === 0 ? (
        <p className="names-pane-empty">No one and nowhere is named in this chapter.</p>
      ) : (
        <ul className="names-pane-list arrive">
          {named.map((name) => (
            <li key={name.id}>
              <button
                type="button"
                className="names-pane-name"
                aria-expanded={opened === name.id}
                onClick={() => setOpen(opened === name.id ? null : { chapter, id: name.id })}
              >
                <span>{name.name}</span>
                <span className="names-pane-verses">
                  {name.kind === "person"
                    ? (name.about ?? "Person")
                    : ["Place", name.about].filter(Boolean).join(", ")}
                  , verse
                  {name.verses.length === 1 ? " " : "s "}
                  {name.verses.join(", ")}
                </span>
              </button>
              {opened === name.id ? (
                <div className="names-pane-card">
                  <PeoplePlacesCard id={name.id} onGo={onGo} onClose={() => setOpen(null)} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
