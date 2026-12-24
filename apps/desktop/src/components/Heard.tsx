import { ArrowRight } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAppearance } from "../appearance";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { useSpeech } from "../speech";
import { useReader } from "../store";
import type { Book, Location } from "../types";
import { useWayOn } from "../wayOn";
import { Finished } from "./Finished";
import { Modal } from "./Modal";

/** How long the word that a chapter was marked as read stays, unless it is held. */
const SHOWN = 6000;

/**
 * What follows a chapter heard in full: the first time, the question whether such chapters are
 * marked as read by themselves; after that, a word that this one was, with a way to undo it. The
 * word is the chapter's moment (Finished.tsx), unless the reader has turned the moment off.
 */
export function Heard({ books }: { books: readonly Book[] }) {
  const { asking, place, marked } = useSpeech();
  const { setMarkHeard, resume } = useSpeech.getState();
  const name = place === null ? "" : `${chapterBook(books, place.book)} ${place.chapter}`;
  const moment = useAppearance((state) => state.moment) === "on";
  const loaded = useNotes((state) => state.progress.loaded);
  const text =
    marked === null ? "" : `${chapterBook(books, marked.book)} ${marked.chapter} marked as read`;
  const answer = (mark: boolean) => {
    setMarkHeard(mark);
    resume();
  };
  return (
    <>
      {/* Always here, so that a screen reader says what comes into it. */}
      <div role="status">
        {marked === null ? null : (
          <Toast
            key={`${marked.book} ${marked.chapter}`}
            card={moment && loaded}
            onUndo={() => void useNotes.getState().setRead(marked, false)}
            onClose={forget}
          >
            {moment && loaded ? (
              <HeardMoment books={books} place={marked} title={text} />
            ) : (
              <p>{text}</p>
            )}
          </Toast>
        )}
      </div>
      {asking ? (
        <Modal label="Chapters heard" className="heard-window" onClose={resume}>
          <h2 className="heard-title">Mark chapters as read after you listen?</h2>
          <p className="settings-words">
            You have listened to all of {name}. Sinai can mark a chapter as read by itself once you
            have heard it from beginning to end. You can change this later in Settings, under Read
            aloud.
          </p>
          <div className="heard-answers">
            <button type="button" className="setting-button" onClick={() => answer(false)}>
              Don't mark them
            </button>
            <button type="button" className="sync-primary" onClick={() => answer(true)}>
              Mark them as read
            </button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

const forget = () => useSpeech.setState({ marked: null });

/**
 * The moment of a chapter heard to its end. The voice reads on into the next chapter by itself, so
 * the way on is given only where the plan followed goes somewhere else.
 */
function HeardMoment({
  books,
  place,
  title,
}: {
  books: readonly Book[];
  place: Location;
  title: string;
}) {
  const read = useNotes((state) => state.progress.read);
  const [at] = useState(() => Date.now());
  const { next, elsewhere, planName } = useWayOn(books, place);
  return (
    <>
      <Finished books={books} read={read} place={place} at={at} title={title} />
      {next === null || !elsewhere ? null : (
        <button
          type="button"
          className="finished-next"
          onClick={() => void useReader.getState().goTo(next)}
        >
          Next in {planName}: {chapterBook(books, next.book)} {next.chapter}
          <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

/** A line over the foot of the window. It goes by itself, but not while pointed at or focused. */
function Toast({
  children,
  card,
  onUndo,
  onClose,
}: {
  children: ReactNode;
  /** It holds a chapter's moment, which is more than a line. */
  card: boolean;
  onUndo: () => void;
  onClose: () => void;
}) {
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  const before = useRef<EventTarget | null>(null);

  // Over the controls, which stand elsewhere on the page than in the listening view.
  const box = useRef<HTMLDivElement>(null);
  const onPage = useSpeech((state) => state.onPage);
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks again when they have moved
  useLayoutEffect(() => {
    const controls = document.querySelector(".listening-dock, .speech-bar");
    if (box.current === null || controls === null) return;
    const { left, width, top } = controls.getBoundingClientRect();
    box.current.style.left = `${left + width / 2}px`;
    box.current.style.bottom = `${window.innerHeight - top + 14}px`;
  }, [onPage]);

  useEffect(() => {
    if (pointed || focused) return;
    const timer = setTimeout(onClose, SHOWN);
    return () => clearTimeout(timer);
  }, [pointed, focused, onClose]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: held while looked at, nothing to press
    <div
      ref={box}
      className={card ? "toast finished-card pop" : "toast pop"}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={(event) => {
        before.current = event.relatedTarget;
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
    >
      {children}
      <button
        type="button"
        className="toast-undo"
        // The listening view keeps its keys: a press takes no focus, and Tab's is given back.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          onUndo();
          onClose();
          if (before.current instanceof HTMLElement) before.current.focus();
        }}
      >
        Undo
      </button>
    </div>
  );
}
