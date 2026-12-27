import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAppearance } from "../appearance";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { useSpeech } from "../speech";
import type { Book } from "../types";
import { Finished, useFinished } from "./Finished";
import { KeepLine, useKeepLine } from "./KeepLine";
import { Modal } from "./Modal";

/** How long the word that a chapter was marked as read stays, unless it is held. */
const SHOWN = 6000;

/**
 * What follows a chapter heard in full: the first time, the question whether such chapters are
 * marked as read by themselves; after that, a word that this one was, with a way to undo it.
 * A line of a finished chapter is picked here too (KeepLine.tsx), and said to be kept.
 *
 * The moment of a chapter marked read (Finished.tsx) is drawn here too, because this is always
 * there: in the word's place for a chapter heard, unless the reader has turned the moment off, and
 * for a chapter the reader marked at its foot.
 */
export function Heard({ books }: { books: readonly Book[] }) {
  const { asking, place, marked } = useSpeech();
  const { setMarkHeard, resume } = useSpeech.getState();
  const name = place === null ? "" : `${chapterBook(books, place.book)} ${place.chapter}`;
  const given = useFinished((state) => state.given);
  const { read, loaded } = useNotes((state) => state.progress);
  const { from, kept } = useKeepLine();
  const moment = useAppearance((state) => state.moment) === "on" && loaded;
  const answer = (mark: boolean) => {
    setMarkHeard(mark);
    resume();
  };
  return (
    <>
      {/* Always here, so that a screen reader says what comes into it. */}
      <div role="status">
        {marked !== null && moment ? (
          <Finished
            key={`heard ${marked.book} ${marked.chapter}`}
            books={books}
            read={read}
            place={marked}
            onUndo={() => void useNotes.getState().setRead(marked, false)}
            onClose={forget}
          />
        ) : marked === null ? (
          given && (
            <Finished
              key={`${given.place.book} ${given.place.chapter}`}
              books={books}
              read={read}
              place={given.place}
              waits={given.keys}
              onGo={given.go}
              onClose={taken}
            />
          )
        ) : (
          <Toast
            key={`${marked.book} ${marked.chapter}`}
            text={`${chapterBook(books, marked.book)} ${marked.chapter} marked as read`}
            onUndo={() => void useNotes.getState().setRead(marked, false)}
            onClose={forget}
          />
        )}
        {kept === null ? null : (
          <Toast
            key={`kept ${kept.book} ${kept.chapter} ${kept.verse}`}
            text={`${chapterBook(books, kept.book)} ${kept.chapter}:${kept.verse} kept among your favourites`}
            onUndo={() =>
              void useNotes.getState().setFavourite(kept, kept.verse, kept.verse, false)
            }
            onClose={dropped}
          />
        )}
      </div>
      {from === null ? null : <KeepLine books={books} from={from} />}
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
const taken = () => useFinished.setState({ given: null });
const dropped = () => useKeepLine.setState({ kept: null });

/**
 * A line over the foot of the window, with a way to undo what it says. It goes by itself, but not
 * while pointed at or focused. Also the word that a prayer was taken off its list (Prayers.tsx).
 */
export function Toast({
  text,
  onUndo,
  onClose,
}: {
  text: string;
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
      className="toast pop"
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={(event) => {
        before.current = event.relatedTarget;
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
    >
      <p>{text}</p>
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
