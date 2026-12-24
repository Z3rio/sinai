import { ArrowRight, ChevronRight } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { introductionOf } from "../introductions";
import { useKeyboardScroll } from "../motion";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { favouritePassages, firstUnread } from "../progress";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import type { Book, ModuleInfo } from "../types";
import { useIsLead, usePane, useView } from "../workspace/pane";
import { useFilmed } from "./FilmShelf";
import { FavouriteList, RecentNotes, sectionColour, usePaneGoTo } from "./HomePage";
import { PageBar } from "./PageBar";
import { PaneRoot } from "./PaneRoot";
import { Print } from "./Print";
import { ReadsAloud } from "./ReadAloud";

const range = (from: number, to: number) => (from === to ? `${from}` : `${from}\u2013${to}`);

/** A book's own page: what it is, how it goes, and how far the reader has come in it. */
export function BookPage({
  info,
  books,
  code,
  strip,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  code: string;
  /** In the workspace: the pane's tab strip, in place of the page's own bar. */
  strip?: ReactNode;
}) {
  const pane = usePane();
  const lead = useIsLead();
  const leading = useRef(lead);
  leading.current = lead;
  const book = books.find((candidate) => candidate.code === code);
  const record = useNotes((state) => state.progress);
  const loadProgress = useNotes((state) => state.loadProgress);
  const notes = useNotes((state) => state.all);
  const loadAll = useNotes((state) => state.loadAll);
  const reading = useView("reading").location;
  const goTo = usePaneGoTo();
  const showHome = () => useReader.getState().showHome(pane.id);
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  useKeyboardScroll(scroller, leading);

  useEffect(() => {
    void loadProgress();
    void loadAll("");
  }, [loadProgress, loadAll]);

  const read = useMemo(
    () => new Set(record.read.filter((entry) => entry.book === code).map((entry) => entry.chapter)),
    [record.read, code],
  );
  const starred = useMemo(
    () =>
      new Set(
        record.favourites
          .filter((entry) => entry.book === code && entry.verse === null)
          .map((entry) => entry.chapter),
      ),
    [record.favourites, code],
  );
  const favourites = useMemo(
    () => favouritePassages(record.favourites.filter((entry) => entry.book === code)),
    [record.favourites, code],
  );
  const bookNotes = useMemo(
    () => notes.notes.filter((note) => note.passage?.book === code),
    [notes.notes, code],
  );

  const filmed = useFilmed(code);

  if (book === undefined) return null;
  const section = sectionOf(book);
  const intro = introductionOf(book.code);
  const readHere = book.chapters.filter((chapter) => read.has(chapter)).length;
  const unread = firstUnread(book, read);
  const first = book.chapters[0] ?? 1;
  const here = reading.book === book.code ? reading.chapter : null;
  // Where to start: where the reader is in this book, else the first chapter not yet read.
  const start = here ?? unread ?? first;
  const action =
    here !== null
      ? `Continue at chapter ${here}`
      : readHere === 0
        ? "Start reading"
        : unread === null
          ? "Read it again"
          : `Continue at chapter ${unread}`;
  const exists = (chapter: number) => book.chapters.includes(chapter);

  return (
    <PaneRoot
      docked={pane.docked}
      lead={lead}
      label={book.name}
      className="pane"
      scrolled={scrolled}
    >
      {strip ?? (
        <PageBar info={info}>
          <button type="button" className="crumb" onClick={showHome}>
            Home
          </button>
          <ChevronRight
            size={12}
            strokeWidth={2}
            aria-hidden="true"
            className="flex-none text-faint"
          />
          <span className="truncate font-medium text-ink">{book.name}</span>
        </PageBar>
      )}
      <div
        ref={scroller}
        className="scroller"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 8)}
      >
        <article key={book.code} className="book chapter-enter">
          <header className="book-head">
            <Print book={book.code} className="book-print" />
            <p className="book-section">
              <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
              {section.label}
            </p>
            <h1 className="chapter-title book-title">{book.name}</h1>
            {intro === null ? null : <p className="book-summary">{intro.summary}</p>}
            <ReadsAloud book={book.code} chapter={start} />
            <div className="book-actions">
              <button
                type="button"
                className="book-start"
                onClick={() => void goTo({ book: book.code, chapter: start })}
              >
                {action}
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <span className="book-tally">
                <span className="meter" aria-hidden="true">
                  <span style={{ width: `${(readHere / book.chapters.length) * 100}%` }} />
                </span>
                {readHere} of {book.chapters.length}{" "}
                {book.chapters.length === 1 ? "chapter" : "chapters"} read
              </span>
            </div>
          </header>

          <section aria-labelledby="book-chapters" className="book-part">
            <h2 id="book-chapters" className="home-heading">
              Chapters
              {filmed.size === 0 ? null : (
                <span className="home-count book-filmed">Can be watched</span>
              )}
            </h2>
            <ol className="book-grid">
              {book.chapters.map((chapter) => {
                const states = [
                  read.has(chapter) ? "read" : null,
                  starred.has(chapter) ? "a favourite" : null,
                  here === chapter ? "where you are" : null,
                  filmed.has(chapter) ? "can be watched" : null,
                ].filter((state) => state !== null);
                return (
                  <li key={chapter}>
                    <button
                      type="button"
                      className="book-cell"
                      data-read={read.has(chapter) ? "" : undefined}
                      data-favourite={starred.has(chapter) ? "" : undefined}
                      data-film={filmed.has(chapter) ? "" : undefined}
                      aria-current={here === chapter ? "location" : undefined}
                      aria-label={`${chapterBook([book], book.code)} ${chapter}${states.length > 0 ? `, ${states.join(", ")}` : ""}`}
                      onClick={() => void goTo({ book: book.code, chapter })}
                    >
                      {chapter}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          {intro === null ? (
            <p className="book-text text-muted">
              There is no introduction to this book yet. Its chapters are above.
            </p>
          ) : (
            <>
              <section aria-labelledby="book-about" className="book-part">
                <h2 id="book-about" className="home-heading">
                  About the book
                </h2>
                {intro.about.map((paragraph) => (
                  <p key={paragraph.slice(0, 32)} className="book-text">
                    {paragraph}
                  </p>
                ))}
                <h3 className="book-subheading">Who wrote it, and when</h3>
                <p className="book-text">{intro.written}</p>
              </section>

              {intro.outline.length === 0 ? null : (
                <section aria-labelledby="book-outline" className="book-part">
                  <h2 id="book-outline" className="home-heading">
                    How it goes
                  </h2>
                  <ol className="book-rows">
                    {intro.outline
                      .filter((part) => exists(part.from))
                      .map((part) => (
                        <li key={part.from}>
                          <button
                            type="button"
                            className="book-row"
                            onClick={() => void goTo({ book: book.code, chapter: part.from })}
                          >
                            <span className="book-row-place">{range(part.from, part.to)}</span>
                            <span className="book-row-title">{part.title}</span>
                          </button>
                        </li>
                      ))}
                  </ol>
                </section>
              )}

              {intro.passages.length === 0 ? null : (
                <section aria-labelledby="book-passages" className="book-part">
                  <h2 id="book-passages" className="home-heading">
                    Well-known passages
                  </h2>
                  <ul className="book-rows">
                    {intro.passages
                      .filter((passage) => exists(passage.chapter))
                      .map((passage) => (
                        <li key={`${passage.chapter}:${passage.verse}`}>
                          <button
                            type="button"
                            className="book-row"
                            onClick={() =>
                              void goTo({
                                book: book.code,
                                chapter: passage.chapter,
                                verse: passage.verse,
                                to: passage.to ?? passage.verse,
                              })
                            }
                          >
                            <span className="book-row-place">
                              {passage.chapter}:{range(passage.verse, passage.to ?? passage.verse)}
                            </span>
                            <span className="book-row-title book-row-serif">{passage.title}</span>
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              )}
            </>
          )}

          <div className="book-yours" style={sectionColour(section)}>
            <FavouriteList
              info={info}
              books={books}
              passages={favourites}
              title="Your favourites in this book"
              empty={null}
            />
            {bookNotes.length === 0 ? null : (
              <RecentNotes
                books={books}
                notes={bookNotes}
                loaded={notes.loaded}
                title="Your notes in this book"
              />
            )}
          </div>
        </article>
      </div>
    </PaneRoot>
  );
}
