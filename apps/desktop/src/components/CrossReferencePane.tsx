import { useEffect, useMemo, useState } from "react";
import { crossReferences, errorMessage } from "../api";
import { excerptKey, useExcerpts } from "../excerpts";
import { chapterBook } from "../navigation";
import { useReader } from "../store";
import type { Book, ChapterLinks, Place } from "../types";
import { PassageList } from "./PassageList";
import { useStudiedVerse, VerseAway, VerseHead, verseName } from "./VerseHead";

export interface CrossReferencePaneProps {
  /**
   * The place to follow: the chapter being read, and the verse being read in it, if any. The
   * links number verses as the KJV does, as the commentaries do.
   */
  place: Place;
  /** Goes to a passage: called when a link is pressed. */
  onGo: (target: Place) => void;
  /** The books of the translation being read, to name passages with. */
  books?: readonly Book[] | undefined;
}

/** What has been read for a chapter. `found` is null when the app has no cross-references. */
type Loaded =
  | { key: string; status: "ready"; found: ChapterLinks | null }
  | { key: string; status: "failed"; problem: string };

/**
 * One verse and the other places in the Bible that speak of the same thing, the most useful
 * first, with their words in the translation being read. The list stays while the reader goes
 * from one of them to the next.
 */
export function CrossReferencePane({ place, onGo, books = [] }: CrossReferencePaneProps) {
  const studied = useStudiedVerse(place, onGo);
  const { at } = studied;
  const key = `${at.book} ${at.chapter}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    let current = true;
    crossReferences(at.book, at.chapter).then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key, at.book, at.chapter]);

  const ready = loaded?.key === key ? loaded : null;
  const links = ready?.status === "ready" ? (ready.found?.links ?? []) : [];
  const verses = useMemo(() => [...new Set(links.map((link) => link.verse))], [links]);
  const passages = useMemo(
    () => links.filter((link) => link.verse === at.verse).map((link) => link.to),
    [links, at.verse],
  );

  const translation = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : "",
  );
  const self = { book: at.book, chapter: at.chapter, from: at.verse, to: at.verse };
  const text = useExcerpts([self], translation).get(excerptKey(self));
  const name = verseName(at, books);
  const info = loaded?.status === "ready" ? loaded.found?.info : undefined;

  return (
    <section className="commentary" aria-label="Cross-references">
      {/* Each verse opens at its top. */}
      <div className="commentary-body" key={`${key}:${at.verse}`}>
        <VerseAway studied={studied} books={books} />
        <p className="commentary-name">Cross-references</p>
        <VerseHead studied={studied} verses={verses} books={books} />
        <p className="verse-text">{text}</p>

        {ready === null ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : ready.status === "failed" ? (
          <p className="commentary-quiet">{ready.problem}</p>
        ) : ready.found === null ? (
          <p className="commentary-quiet">No cross-references are installed.</p>
        ) : verses.length === 0 ? (
          <p className="commentary-quiet">
            No cross-references from {chapterBook(books, at.book)} {at.chapter}.
          </p>
        ) : passages.length === 0 ? (
          <p className="commentary-quiet">No cross-references from this verse.</p>
        ) : (
          <>
            <h3 className="pane-heading">
              {passages.length === 1 ? "One place" : `${passages.length} places`} on the same thing
            </h3>
            <p className="pane-hint">
              The most useful first. Press one to read it in its chapter; this list stays.
              {place.verse === undefined
                ? " For another verse, press its number in the text."
                : null}
            </p>
            <PassageList passages={passages} books={books} onGo={studied.go} here={place} />
          </>
        )}

        {info === undefined ? null : (
          <footer className="commentary-credit">
            <p>
              {info.source ?? info.name}. {info.license}.
            </p>
          </footer>
        )}
        <span className="sr-only" aria-live="polite">
          {ready === null ? "" : name}
        </span>
      </div>
    </section>
  );
}
