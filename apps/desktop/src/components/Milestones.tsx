import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useCountsDays } from "../appearance";
import {
  booksRead,
  howFar,
  type MilestoneId,
  milestoneAbout,
  milestoneName,
  milestonesOf,
} from "../milestones";
import { bookName } from "../navigation";
import { useNotes } from "../notes";
import { showPlace } from "../places";
import { localDate } from "../progress";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import type { Book, ReadChapter } from "../types";
import { usePane } from "../workspace/pane";
import { sectionColour } from "./HomePage";
import { Print, printOf } from "./Print";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** When Today's row was last pressed, so that Stats opens at the milestones it leads to. */
let sought = 0;

/** How much of the way to a milestone is behind, as a meter. */
const Way = ({ share }: { share: number }) => (
  <span className="meter" aria-hidden="true">
    <span style={{ width: `${share * 100}%` }} />
  </span>
);

/** One milestone on the shelf: its print, its name and what stands under it. A press says what it is for. */
function Milestone({
  id,
  ahead = false,
  open,
  onPress,
  children,
}: {
  id: MilestoneId;
  ahead?: boolean;
  open: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <li>
      <button type="button" className="milestone" aria-expanded={open} onClick={onPress}>
        <Print book={id} className="milestone-print" ahead={ahead} />
        <span className="milestone-words">
          <span className="milestone-name">{milestoneName(id)}</span>
          {children}
          {open ? <span className="milestone-about">{milestoneAbout(id)}</span> : null}
        </span>
      </button>
    </li>
  );
}

/**
 * What the reading has come to and what it is on the way to, at the foot of Stats: every
 * milestone with its print. Those reached come first, in the order they were, in colour and with
 * their day; then those ahead, the nearest first, without their ink, over a meter and how far off
 * they are. Under them the print of every book read through, as a shelf; a book not finished is
 * simply not there.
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
  const { reached, ahead } = useMemo(
    () => milestonesOf(books, read, Date.now(), rows, byHeart),
    [books, read, rows, byHeart],
  );
  const shelf = useMemo(
    () => booksRead(books, read).filter(({ book }) => printOf(book.code, false) !== undefined),
    [books, read],
  );
  const [open, setOpen] = useState<MilestoneId | null>(null);
  const press = (id: MilestoneId) => () => setOpen(open === id ? null : id);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (Date.now() - sought < 2000) panel.current?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <>
      <section ref={panel} className="home-panel" aria-labelledby="stats-milestones">
        <h2 id="stats-milestones" className="home-heading">
          Milestones
          <span className="home-heading-count">
            {reached.length} of {reached.length + ahead.length}
          </span>
        </h2>
        <ul className="milestones">
          {reached.map(({ id, at, book }) => (
            <Milestone key={id} id={id} open={open === id} onPress={press(id)}>
              <span>
                <time dateTime={localDate(at)}>{day.format(at)}</time>
                {book === null ? null : ` \u00b7 ${bookName(books, book)}`}
              </span>
            </Milestone>
          ))}
          {ahead.map((one) => (
            <Milestone
              key={one.id}
              id={one.id}
              ahead
              open={open === one.id}
              onPress={press(one.id)}
            >
              <Way share={one.share} />
              <span>{howFar(one, books)}</span>
            </Milestone>
          ))}
        </ul>
      </section>
      {shelf.length === 0 ? null : (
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
      )}
    </>
  );
}

/**
 * Today's row for the nearest milestone not yet reached: its print without its ink, a meter and
 * how far off it is. A press shows them all, on Stats. Nothing once every one is reached.
 */
export function NextMilestone({ books, now }: { books: readonly Book[]; now: number }) {
  const pane = usePane();
  const rows = useCountsDays();
  const read = useNotes((state) => state.progress.read);
  const byHeart = useNotes((state) => state.progress.byHeart);
  const next = useMemo(
    () => milestonesOf(books, read, now, rows, byHeart).next,
    [books, read, now, rows, byHeart],
  );
  if (next === null) return null;
  const far = howFar(next, books);
  return (
    <button
      type="button"
      className="today-milestone"
      aria-label={`Next milestone: ${milestoneName(next.id)}. ${far}`}
      onClick={() => {
        sought = Date.now();
        showPlace("stats", pane.id);
      }}
    >
      <Print book={next.id} className="milestone-print" ahead />
      <span className="today-milestone-words">
        <span>Next milestone</span>
        <span className="today-milestone-name">{milestoneName(next.id)}</span>
        <span className="today-milestone-far">
          <Way share={next.share} />
          {far}
        </span>
      </span>
    </button>
  );
}
