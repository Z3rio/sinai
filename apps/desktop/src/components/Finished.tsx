import { ArrowRight, Flame } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { create } from "zustand";
import { useCountsDays } from "../appearance";
import { finishedOf, howNear, milestoneName, milestoneSaid } from "../milestones";
import { reducedMotion } from "../motion";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import { restOf } from "../streak";
import type { Book, Location, ReadChapter } from "../types";
import { useWayOn } from "../wayOn";
import { sectionColour } from "./HomePage";
import { useKeepLine } from "./KeepLine";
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
 * The chapter the reader has just marked read at its foot, and how its pane goes on from it, while
 * the chapter's moment shows (it is drawn by Heard.tsx, which is always there).
 */
/** Keys that leave a card that waits for the keyboard waiting. */
const STILL_WAITING = ["Tab", "Shift", "Control", "Alt", "Meta"];

export const useFinished = create<{
  /** `keys`: the press that marked it came from the keyboard, so its moment waits for a key. */
  given: { place: Location; go: (to: Location) => void; keys: boolean } | null;
}>(() => ({ given: null }));

/** How long the moment stays (ms) unless it is held, and how much longer with more to say. */
const STAY = 2600;
const STAY_FULL = 3600;
const STAY_MILESTONE = 5200;
const names = new Intl.ListFormat("en-GB", { type: "conjunction" });
/** A name as it stands inside a sentence: "the first book finished". */
const inWords = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);
/** How long it takes to go: `--quick`, as in finished.css. */
const LEAVE = 120;
/** How far down a finger takes it before letting go sends it away, in pixels. */
const SWIPE = 44;

/**
 * The flecks of ink that fly from the press: which way (degrees), how far (px) and how large
 * (px). Set by hand so that they fall unevenly, as ink does. The first twelve are a chapter's;
 * a finished book or a milestone has them all.
 */
const FLECKS: readonly (readonly [number, number, number])[] = [
  [8, 80, 8],
  [37, 66, 5],
  [71, 86, 6],
  [98, 64, 9],
  [131, 90, 5],
  [158, 72, 8],
  [196, 84, 6],
  [224, 62, 5],
  [259, 88, 8],
  [287, 70, 6],
  [318, 94, 5],
  [344, 66, 9],
  [22, 108, 6],
  [55, 98, 8],
  [115, 106, 5],
  [145, 96, 6],
  [178, 110, 8],
  [241, 100, 5],
  [303, 108, 6],
  [331, 92, 8],
];

/** A figure that turns over from what it was to what it is. Only what it is is read out. */
function Tick({ from, to }: { from: number; to: number }) {
  return (
    <>
      <span className="sr-only">{to}</span>
      <span className="finished-tick" aria-hidden="true">
        <span>{from}</span>
        <span>{to}</span>
      </span>
    </>
  );
}

/**
 * What marking a chapter read gives back, as a card over the text: the chapter's number pressed
 * the way a block is pressed on paper, with a burst of ink flecks; that it is read; how far the
 * book has come, its strip filling by one; the days in a row, when this is the day's first
 * chapter; a milestone it reached, whose own print is pressed in beside its name, or how near the
 * next one is; the way on; and an offer to keep a line of the chapter (KeepLine.tsx). A chapter that finishes its book presses the book's own print
 * whole. It wears the colour of the book's part of the Bible, goes by itself unless it is held,
 * and at once on Escape, a tap, a press anywhere else or a swipe down.
 *
 * Its buttons are the last stops of the page, further off than a keyboard gets in the time it
 * stays. So for a chapter marked from the keyboard (`waits`) it stays while Tab is on its way to
 * it, and goes by itself, as ever, from the first other key. It still takes no focus when it
 * comes: in the listening view the keys stay with the listening.
 */
export function Finished({
  books,
  read,
  place,
  waits = false,
  onGo,
  onUndo,
  onClose,
}: {
  books: readonly Book[];
  read: readonly ReadChapter[];
  place: Location;
  /** The chapter was marked from the keyboard: it does not go before a key says so. */
  waits?: boolean;
  /** Goes on from the chapter; by default in the pane that leads. */
  onGo?: (to: Location) => void;
  /** Takes the mark back. Given for a chapter marked by itself, as one heard to its end is. */
  onUndo?: () => void;
  onClose: () => void;
}) {
  const book = books.find((candidate) => candidate.code === place.book);
  const counted = useCountsDays();
  const [at] = useState(() => Date.now());
  const byHeart = useNotes((state) => state.progress.byHeart);
  const finished = useMemo(
    // A reader who has the days in a row left out is told nothing of them here either.
    () => finishedOf(books, read, place, at, byHeart, counted),
    [books, read, place, at, byHeart, counted],
  );
  const mine = useMemo(
    () =>
      new Set([
        ...read.filter((entry) => entry.book === place.book).map((entry) => entry.chapter),
        place.chapter,
      ]),
    [read, place],
  );
  const { next, elsewhere, planName } = useWayOn(books, place);
  // A voice that marked the chapter reads on by itself: only the plan's way elsewhere is offered.
  const way = onUndo === undefined || elsewhere ? next : null;
  const done = finished !== null && finished.read === finished.total;
  // The greatest milestone the chapter reached, and any others it reached with it.
  const [reached, ...others] = finished?.milestones ?? [];
  const full = done || reached !== undefined;

  const card = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [waiting, setWaiting] = useState(waits);
  const before = useRef<EventTarget | null>(null);
  const leave = useCallback(() => {
    if (reducedMotion()) onClose();
    else setLeaving(true);
  }, [onClose]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onClose, LEAVE);
    return () => clearTimeout(timer);
  }, [leaving, onClose]);

  useEffect(() => {
    if (pointed || focused || leaving || waiting) return;
    const stay = reached !== undefined ? STAY_MILESTONE : full ? STAY_FULL : STAY;
    const timer = setTimeout(leave, stay);
    return () => clearTimeout(timer);
  }, [pointed, focused, leaving, waiting, leave, full, reached]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
      // Tab is on its way here; a modifier by itself says nothing (Control hushes a screen
      // reader); the key that marked the chapter may still be held. Any other key and the
      // reader has gone on to something else.
      else if (!STILL_WAITING.includes(event.key) && !event.repeat) setWaiting(false);
    };
    const onPress = (event: PointerEvent) => {
      if (event.target instanceof Node && card.current?.contains(event.target)) return;
      leave();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress, true);
    };
  }, [leave]);

  // On a computer it stands over the text, not over the list of books beside it.
  useLayoutEffect(() => {
    const desk = document.querySelector(".desk");
    if (card.current === null || desk === null) return;
    card.current.style.left = `${desk.getBoundingClientRect().left}px`;
  }, []);

  // A finger takes it down with it, and away if it lets go far enough down.
  const drag = useRef<{ id: number; y: number; moved: boolean } | null>(null);
  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    const press = drag.current;
    if (press?.id !== event.pointerId) return;
    // One that moved is kept for the click that may follow it, which is then not a tap.
    if (!press.moved) drag.current = null;
    event.currentTarget.style.transition = "";
    if (press.moved && event.clientY - press.y > SWIPE) leave();
    else event.currentTarget.style.translate = "";
  };

  if (book === undefined || finished === null) return null;
  const streak = counted ? finished.streak : null;
  const { next: ahead } = finished;
  /** Presses take no focus (the listening view keeps its keys), and Tab's is given back. */
  const pressed = (act: () => void) => () => {
    act();
    onClose();
    if (before.current instanceof HTMLElement) before.current.focus();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a tap sends it away, as Escape does
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape sends it away, wherever the focus is
    <div
      ref={card}
      className="finished tint"
      style={sectionColour(sectionOf(book))}
      data-done={done ? "" : undefined}
      data-full={full ? "" : undefined}
      data-reached={reached === undefined ? undefined : ""}
      data-leaving={leaving ? "" : undefined}
      onClick={(event) => {
        // The end of a swipe is not a tap, and a button answers for itself.
        if (drag.current?.moved) drag.current = null;
        else if (!(event.target instanceof Element && event.target.closest("button"))) leave();
      }}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          before.current = event.relatedTarget;
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
      onPointerDown={(event) => {
        drag.current =
          event.pointerType === "touch"
            ? { id: event.pointerId, y: event.clientY, moved: false }
            : null;
      }}
      onPointerMove={(event) => {
        const press = drag.current;
        if (press?.id !== event.pointerId) return;
        const down = Math.max(0, event.clientY - press.y);
        if (!press.moved && down > 6) {
          press.moved = true;
          // The finger keeps it even when it runs ahead of the card.
          event.currentTarget.setPointerCapture?.(event.pointerId);
          event.currentTarget.style.transition = "none";
        }
        if (press.moved) event.currentTarget.style.translate = `0 ${down}px`;
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="finished-press">
        <span className="finished-flecks" aria-hidden="true">
          {FLECKS.slice(0, full ? FLECKS.length : 12).map(([turn, reach, size]) => (
            <i
              key={turn}
              style={
                {
                  "--x": `${Math.round(Math.cos((turn * Math.PI) / 180) * reach)}px`,
                  "--y": `${Math.round(Math.sin((turn * Math.PI) / 180) * reach)}px`,
                  width: size,
                  height: size,
                } as CSSProperties
              }
            />
          ))}
        </span>
        {done && printOf(book.code, false) !== undefined ? (
          <Print book={book.code} className="finished-print" />
        ) : (
          <span className="finished-stamp" aria-hidden="true">
            {place.chapter}
          </span>
        )}
      </div>
      <p className="finished-title">
        {done ? book.name : `${chapterBook(books, place.book)} ${place.chapter}`} read
      </p>
      {book.chapters.length < 2 ? null : (
        <ChapterMarks chapters={book.chapters} read={mine} here={place.chapter} fresh />
      )}
      <p className="finished-count">
        {done ? (
          finished.total === 1 ? (
            "Its one chapter"
          ) : (
            `All ${finished.total} chapters`
          )
        ) : (
          <>
            <Tick from={finished.read - 1} to={finished.read} /> of {finished.total} in {book.name}
          </>
        )}
      </p>
      {streak === null ? null : (
        <p className="finished-streak">
          <Flame className="finished-flame" size={17} strokeWidth={1.75} aria-hidden="true" />
          {streak.days === 1 ? (
            "Day one"
          ) : (
            <span>
              <Tick from={streak.from} to={streak.days} /> days in a row{restOf(streak.rest)}
            </span>
          )}
        </p>
      )}
      {reached === undefined ? null : (
        <div className="finished-milestones">
          <p className="finished-milestone">
            <Print book={reached.id} className="milestone-print" />
            <span className="finished-milestone-name">{milestoneName(reached.id)}</span>
            <span className="finished-milestone-said">{milestoneSaid(reached.id)}</span>
          </p>
          {others.length === 0 ? null : (
            <p className="finished-also">
              <span className="finished-also-prints">
                {others.map(({ id }) => (
                  <Print key={id} book={id} className="milestone-print" />
                ))}
              </span>
              <span>
                Also reached: {names.format(others.map(({ id }) => inWords(milestoneName(id))))}.
              </span>
            </p>
          )}
        </div>
      )}
      {ahead === null || (reached === undefined && !finished.near) ? null : (
        <p className="finished-ahead">
          {reached === undefined ? "" : "Next milestone: "}
          {howNear(ahead, books)}.
        </p>
      )}
      {way === null ? null : (
        <button
          type="button"
          className="finished-next"
          onMouseDown={(event) => event.preventDefault()}
          onClick={pressed(() => (onGo ?? useReader.getState().goTo)(way))}
        >
          {elsewhere ? `Next in ${planName}` : "Next"}: {chapterBook(books, way.book)} {way.chapter}
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
      <div className="finished-more">
        <button
          type="button"
          className="finished-undo"
          onMouseDown={(event) => event.preventDefault()}
          onClick={pressed(() => useKeepLine.setState({ from: place }))}
        >
          Keep a line
        </button>
        {onUndo === undefined ? null : (
          <button
            type="button"
            className="finished-undo"
            onMouseDown={(event) => event.preventDefault()}
            onClick={pressed(onUndo)}
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
}
