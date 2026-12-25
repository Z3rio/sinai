import { useMemo } from "react";
import { useCountsDays } from "../appearance";
import { timesGoneOver } from "../byHeart";
import { booksRead, howFar, milestoneName, milestonesOf } from "../milestones";
import { bookName } from "../navigation";
import { useNotes } from "../notes";
import { localDate } from "../progress";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import type { Book, ReadChapter } from "../types";
import { usePane } from "../workspace/pane";
import { sectionColour } from "./HomePage";
import { Print, printOf } from "./Print";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * What the reading has come to, kept, at the foot of Stats: the milestones reached with
 * the day of each, the nearest one ahead shown faintly with how far off it is, and the print of
 * every book read through, as a shelf. What is not reached, and a book not finished, is simply not
 * here; how many books are finished is counted above, with the whole Bible.
 */
export function Milestones({
  books,
  read,
}: {
  books: readonly Book[];
  read: readonly ReadChapter[];
}) {
  const pane = usePane();
  const rows = useCountsDays();
  const byHeart = useNotes((state) => state.progress.byHeart);
  const { reached, next } = useMemo(
    () => milestonesOf(books, read, Date.now(), rows, timesGoneOver(byHeart)),
    [books, read, rows, byHeart],
  );
  const shelf = useMemo(
    () => booksRead(books, read).filter(({ book }) => printOf(book.code, false) !== undefined),
    [books, read],
  );
  const milestones = (
    <section className="home-panel" aria-labelledby="stats-milestones">
      <h2 id="stats-milestones" className="home-heading">
        Milestones
      </h2>
      <ul className="milestones-list">
        {reached.map(({ id, at, book }) => (
          <li key={id}>
            <span className="milestones-name">
              {milestoneName(id)}
              {book === null ? null : (
                <span className="milestones-book">{bookName(books, book)}</span>
              )}
            </span>
            <time dateTime={localDate(at)}>{day.format(at)}</time>
          </li>
        ))}
        {next === null ? null : (
          <li className="milestones-ahead">
            <span>{milestoneName(next.id)}</span>
            <span>{howFar(next, books)}</span>
          </li>
        )}
      </ul>
    </section>
  );
  // Alone until a book is read through; then the shelf stands beside them.
  if (shelf.length === 0) return milestones;
  return (
    <div className="home-grid">
      {milestones}
      <section className="home-panel" aria-labelledby="stats-shelf">
        <h2 id="stats-shelf" className="home-heading">
          Books read
        </h2>
        <ul className="print-shelf">
          {shelf.map(({ book, at }) => (
            <li key={book.code}>
              <button
                type="button"
                className="print-shelf-book tint"
                style={sectionColour(sectionOf(book))}
                title={`Read ${day.format(at)}`}
                onClick={() => useReader.getState().showBook(book.code, pane.id)}
              >
                <Print book={book.code} />
                {book.name}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
