import { useMemo } from "react";
import { finishedOf, milestoneName } from "../milestones";
import { sectionOf } from "../sections";
import type { Book, Location, ReadChapter } from "../types";
import { sectionColour } from "./HomePage";
import { Print, printOf } from "./Print";

/** Every chapter of a book as a mark, the read ones in the book's colour. */
export function ChapterMarks({
  chapters,
  read,
  here,
  fresh,
}: {
  chapters: readonly number[];
  read: ReadonlySet<number>;
  /** The chapter being read. */
  here: number;
  /** Its mark has just been made, and comes in. */
  fresh: boolean;
}) {
  return (
    <div
      className="chapter-marks"
      aria-hidden="true"
      style={{ gap: chapters.length > 60 ? 1 : chapters.length > 30 ? 2 : 3 }}
    >
      {chapters.map((chapter) => (
        <span
          key={chapter}
          data-read={read.has(chapter) ? "" : undefined}
          data-here={chapter === here ? "" : undefined}
          data-fresh={chapter === here && fresh ? "" : undefined}
        />
      ))}
    </div>
  );
}

/**
 * What marking a chapter read gives back: its number pressed the way a block is pressed on paper,
 * how far the book has come with the book's strip filling by one, and the milestone the chapter
 * reached, if it reached one. A chapter that finishes its book presses the book's own print whole
 * in the number's place. It wears the colour of the book's part of the Bible wherever it stands.
 */
export function Finished({
  books,
  read,
  place,
  at,
  title,
}: {
  books: readonly Book[];
  read: readonly ReadChapter[];
  place: Location;
  /** When the chapter was marked. */
  at: number;
  /** What happened, where the page around it does not say: "Genesis 3 marked as read". */
  title?: string;
}) {
  const book = books.find((candidate) => candidate.code === place.book);
  const finished = useMemo(() => finishedOf(books, read, place, at), [books, read, place, at]);
  const mine = useMemo(
    () =>
      new Set([
        ...read.filter((entry) => entry.book === place.book).map((entry) => entry.chapter),
        place.chapter,
      ]),
    [read, place],
  );
  if (book === undefined || finished === null) return null;
  const done = finished.read === finished.total;
  const milestone = finished.milestone === null ? null : milestoneName(finished.milestone.id);

  return (
    <div
      className="finished tint"
      style={sectionColour(sectionOf(book))}
      data-done={done ? "" : undefined}
    >
      {done && printOf(book.code, false) !== undefined ? (
        <Print book={book.code} className="finished-print" />
      ) : (
        <span className="finished-stamp" aria-hidden="true">
          {place.chapter}
        </span>
      )}
      <div className="finished-words">
        {title === undefined ? null : <p className="finished-title">{title}</p>}
        {done ? (
          <>
            <p className="finished-book">{book.name} read</p>
            <p className="finished-count">
              {finished.total === 1 ? "Its one chapter" : `All ${finished.total} chapters`}
            </p>
          </>
        ) : (
          <p className="finished-count">
            <span className="sr-only">{finished.read}</span>
            {/* The count turns over from what it was. */}
            <span className="finished-tick" aria-hidden="true">
              <span>{finished.read - 1}</span>
              <span>{finished.read}</span>
            </span>{" "}
            of {finished.total} in {book.name}
          </p>
        )}
        {book.chapters.length < 2 ? null : (
          <ChapterMarks chapters={book.chapters} read={mine} here={place.chapter} fresh />
        )}
        {milestone === null ? null : (
          <p className="finished-milestone">
            A milestone: <span>{milestone.charAt(0).toLowerCase() + milestone.slice(1)}</span>.
          </p>
        )}
      </div>
    </div>
  );
}
