import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { crossReferences, errorMessage } from "../api";
import { type ExcerptOf, excerptKey, useExcerpts } from "../excerpts";
import { scrollBehaviour } from "../motion";
import { bookName } from "../navigation";
import { useReader } from "../store";
import type { Book, ChapterLinks, CrossReference, Place, Reference } from "../types";
import { placeOf, referenceName } from "./CommentaryPane";

/** How many links a verse shows by name before "more", until it is opened. */
const NAMED = 6;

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
 * The passages each verse of the chapter being read links to, from the cross-references, the
 * most useful first. The verse being read is open: its passages in full, with their words in the
 * translation being read. Any other verse opens with a press on it, and shows a few passages by
 * name until then.
 */
export function CrossReferencePane({ place, onGo, books = [] }: CrossReferencePaneProps) {
  const { book, chapter, verse } = place;
  const key = `${book} ${chapter}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // A verse opened here, until the text goes to another place.
  const here = `${key}:${verse ?? ""}`;
  const [chosen, setChosen] = useState<{ here: string; verse: number | undefined } | null>(null);
  const open = chosen?.here === here ? chosen.verse : verse;
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    crossReferences(book, chapter).then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key, book, chapter]);

  // What was read last stays in view until the next chapter's links are in.
  const found = loaded?.status === "ready" ? loaded.found : null;
  const fresh = loaded?.key === key;
  const verses = useMemo(() => byVerse(found?.links ?? []), [found]);
  const opened = fresh ? verses.find(([at]) => at === open) : undefined;

  const translation = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : "",
  );
  const passages = useMemo(() => (opened?.[1] ?? []).map((link) => excerptOf(link.to)), [opened]);
  const words = useExcerpts(passages, translation);

  // Brings the open verse to the top of the pane, or a new chapter's start, as the commentary
  // does: gliding within a chapter, placed at once in a new one.
  const placed = useRef<string | null>(null);
  const openAt = opened?.[0] ?? null;
  useLayoutEffect(() => {
    const box = body.current;
    if (box === null || !fresh) return;
    const sameChapter = placed.current === key;
    placed.current = key;
    const target =
      openAt === null ? null : box.querySelector<HTMLElement>(`[data-entry="${openAt}"]`);
    if (target === null && sameChapter) return;
    const top = target === null ? 0 : Math.max(0, target.offsetTop - 12);
    const behavior = sameChapter ? scrollBehaviour() : "auto";
    if (typeof box.scrollTo === "function") {
      box.scrollTo({ top, behavior });
    } else {
      box.scrollTop = top;
    }
  }, [fresh, openAt, key]);

  const placeName = `${bookName(books, book)} ${chapter}`;
  const toggle = (at: number) => setChosen({ here, verse: at === open ? undefined : at });
  const link = (to: Reference) => (
    <button
      type="button"
      className="commentary-link"
      title={`Go to ${referenceName(to, books)}`}
      onClick={() => onGo(placeOf(to))}
    >
      {referenceName(to, books)}
    </button>
  );

  return (
    <section className="commentary" aria-label="Cross-references">
      <div className="commentary-body" ref={body}>
        <p className="commentary-title">
          <span className="commentary-name">Cross-references</span>
          <span className="commentary-place">{placeName}</span>
        </p>

        {loaded === null ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : loaded.status === "failed" ? (
          <p className="commentary-quiet">{loaded.problem}</p>
        ) : found === null ? (
          <p className="commentary-quiet">No cross-references are installed.</p>
        ) : verses.length === 0 && fresh ? (
          <p className="commentary-quiet">No cross-references from {placeName}.</p>
        ) : (
          <div className={fresh ? undefined : "opacity-60"}>
            {verses.map(([at, links]) => {
              const current = at === openAt;
              const more = links.length - NAMED;
              return (
                <article
                  key={at}
                  className="commentary-entry"
                  data-entry={at}
                  data-current={current ? "" : undefined}
                  aria-current={current ? "location" : undefined}
                >
                  <h3 className="commentary-range">
                    <button
                      type="button"
                      className="xref-verse"
                      aria-expanded={current}
                      onClick={() => toggle(at)}
                    >
                      Verse {at}
                    </button>
                  </h3>
                  {current ? (
                    <ul className="xref-list">
                      {links.map(({ to }) => (
                        <li key={excerptKey(excerptOf(to))}>
                          {link(to)}
                          <span className="xref-words">
                            {words.get(excerptKey(excerptOf(to))) ?? ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="xref-names">
                      {links.slice(0, NAMED).map(({ to }, index, named) => (
                        <Fragment key={excerptKey(excerptOf(to))}>
                          {/* A name keeps its dot, so no line starts with one. */}
                          <span className="xref-name">
                            {link(to)}
                            {index < named.length - 1 ? (
                              <span aria-hidden="true">{"\u00a0·"}</span>
                            ) : null}
                          </span>{" "}
                        </Fragment>
                      ))}
                      {more > 0 ? (
                        <button type="button" className="xref-more" onClick={() => toggle(at)}>
                          {more} more
                        </button>
                      ) : null}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {found === null ? null : (
          <footer className="commentary-credit">
            <p>
              {found.info.source ?? found.info.name}. {found.info.license}.
            </p>
          </footer>
        )}
      </div>
    </section>
  );
}

/** The links grouped by the verse they are from, in order. */
function byVerse(links: readonly CrossReference[]): [number, CrossReference[]][] {
  const verses: [number, CrossReference[]][] = [];
  for (const link of links) {
    const last = verses.at(-1);
    if (last?.[0] === link.verse) last[1].push(link);
    else verses.push([link.verse, [link]]);
  }
  return verses;
}

/** The words to show for a passage: all of it in one chapter, or its first verse. */
export function excerptOf(to: Reference): ExcerptOf {
  return {
    book: to.book,
    chapter: to.chapter,
    from: to.verse,
    to: to.end_chapter === to.chapter ? to.end_verse : to.verse,
  };
}
