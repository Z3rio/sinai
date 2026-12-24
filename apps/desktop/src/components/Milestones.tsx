import { useMemo } from "react";
import { booksRead, howFar, milestoneName, milestonesOf } from "../milestones";
import { bookName } from "../navigation";
import { localDate } from "../progress";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import type { Book, ReadChapter } from "../types";
import { usePane } from "../workspace/pane";
import { sectionColour } from "./HomePage";
import { Print, printOf } from "./Print";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * What the reading has come to, kept: the milestones reached with the day of each, the nearest
 * one ahead shown faintly with how far off it is, and the print of every book read through, as a
 * small shelf. What is not reached, and a book not finished, is simply not here.
 */
export function Milestones({
  books,
  read,
}: {
  books: readonly Book[];
  read: readonly ReadChapter[];
}) {
  const pane = usePane();
  const { reached, next } = useMemo(() => milestonesOf(books, read, Date.now()), [books, read]);
  const shelf = useMemo(
    () => booksRead(books, read).filter(({ book }) => printOf(book.code, false) !== undefined),
    [books, read],
  );
  return (
    <div className="milestones">
      <h3 className="milestones-heading">Milestones</h3>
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
      {shelf.length === 0 ? null : (
        <>
          <h3 className="milestones-heading">
            Books read
            <span className="home-count">{shelf.length}</span>
          </h3>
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
        </>
      )}
    </div>
  );
}
