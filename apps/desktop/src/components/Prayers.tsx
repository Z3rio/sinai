import { Check, HandHeart, Pencil, Undo2, X } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { jump } from "../jump";
import { useNotes } from "../notes";
import type { Book, Passage, Prayer } from "../types";
import { Toast } from "./Heard";
import { usePaneGoTo } from "./HomePage";
import { Invite } from "./Invite";
import { passageName } from "./NotesPanel";

/** The longest prayer line, so a list stays a list. */
const LONGEST = 300;

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const fullDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** The day of a moment, as a prayer list says it: "3 Dec", with the year once it is another. */
export const dayOf = (time: number, now: number): string =>
  (new Date(time).getFullYear() === new Date(now).getFullYear() ? dayMonth : fullDate).format(time);

/** A typed reference with a verse, such as `phil 4:6` or `Psalm 121:1-2`, as a passage. */
export function prayerVerse(books: readonly Book[], typed: string): Passage | null {
  const found = jump(books, typed, { book: "", chapter: 0 }, 1)[0];
  if (found?.verse === undefined) return null;
  return {
    book: found.book.code,
    chapter: found.chapter,
    verse: found.verse,
    end_chapter: found.chapter,
    end_verse: Math.max(found.verse, found.to ?? found.verse),
  };
}

/**
 * Prayers, under Yours: a private list, kept in the notebook and synced sealed like the notes. A
 * line each, perhaps on a verse, with the day it was added. One marked answered is kept, with
 * its day, in a quiet list of its own under the rest.
 */
export function PrayerList({ books }: { books: readonly Book[] }) {
  const prayers = useNotes((state) => state.progress.prayers);
  const { addPrayer } = useNotes.getState();
  const [body, setBody] = useState("");
  const [verse, setVerse] = useState("");
  const [wrong, setWrong] = useState(false);
  const [answeredOpen, setAnsweredOpen] = useState(false);
  /** The prayer just taken off, while it can still be put back. */
  const [taken, setTaken] = useState<Prayer | null>(null);
  const [now] = useState(() => Date.now());
  const praying = prayers.filter((prayer) => prayer.answered === null);
  const answered = prayers
    .filter((prayer) => prayer.answered !== null)
    .sort((a, b) => (b.answered ?? 0) - (a.answered ?? 0));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (body.trim() === "") return;
    const passage = verse.trim() === "" ? null : prayerVerse(books, verse);
    if (verse.trim() !== "" && passage === null) {
      setWrong(true);
      return;
    }
    void addPrayer(body.trim(), passage);
    setBody("");
    setVerse("");
    setWrong(false);
  };

  return (
    <section aria-labelledby="home-prayers" className="home-panel prayers">
      <h2 id="home-prayers" className="home-heading">
        Prayers
        {praying.length > 0 ? <span className="home-count">{praying.length}</span> : null}
      </h2>
      <form className="prayers-form" onSubmit={submit}>
        <input
          className="prayers-field"
          aria-label="A prayer"
          placeholder="Who or what to pray for"
          maxLength={LONGEST}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <div className="prayers-end">
          <input
            className="prayers-field prayers-verse"
            aria-label="On a verse, if you like"
            aria-invalid={wrong}
            aria-describedby={wrong ? "prayers-wrong" : undefined}
            placeholder="Verse, if any"
            spellCheck={false}
            autoComplete="off"
            value={verse}
            onChange={(event) => {
              setVerse(event.target.value);
              setWrong(false);
            }}
          />
          <button type="submit" className="prayers-add" disabled={body.trim() === ""}>
            Add
          </button>
        </div>
      </form>
      {wrong ? (
        <p id="prayers-wrong" className="prayers-wrong" role="alert">
          That is not a verse Sinai knows. Try one such as Philippians 4:6.
        </p>
      ) : null}
      {praying.length === 0 ? (
        // The sentence alone: the field above is the way in.
        <Invite icon={HandHeart}>
          Keep a line for each person or thing you pray for, on a verse if you like. When one is
          answered, mark it: it is kept, with its day, under Answered.
        </Invite>
      ) : (
        <ul className="prayers-list" aria-label="Still praying for">
          {praying.map((prayer) => (
            <PrayerRow key={prayer.id} prayer={prayer} books={books} now={now} onTaken={setTaken} />
          ))}
        </ul>
      )}
      {answered.length === 0 ? null : (
        <>
          <button
            type="button"
            className="home-more"
            aria-expanded={answeredOpen}
            onClick={() => setAnsweredOpen(!answeredOpen)}
          >
            Answered ({answered.length})
          </button>
          {answeredOpen ? (
            <ul className="prayers-list" data-answered="" aria-label="Answered">
              {answered.map((prayer) => (
                <PrayerRow
                  key={prayer.id}
                  prayer={prayer}
                  books={books}
                  now={now}
                  onTaken={setTaken}
                />
              ))}
            </ul>
          ) : null}
        </>
      )}
      {/* Always here, so that a screen reader says what comes into it; and outside the page,
          which scrolls, so that it stands at the foot of the window. */}
      {createPortal(
        <div role="status">
          {taken === null ? null : (
            <Toast
              key={taken.id}
              text="Taken off the list"
              onUndo={() => void useNotes.getState().changePrayer(taken)}
              onClose={() => setTaken(null)}
            />
          )}
        </div>,
        document.body,
      )}
    </section>
  );
}

function PrayerRow({
  prayer,
  books,
  now,
  onTaken,
}: {
  prayer: Prayer;
  books: readonly Book[];
  now: number;
  /** Told the prayer as it was, once it is taken off, so that it can be put back. */
  onTaken: (prayer: Prayer) => void;
}) {
  const goTo = usePaneGoTo();
  const { setAnswered, changePrayer, removePrayer } = useNotes.getState();
  const { passage, answered } = prayer;
  /** The words being changed, or null while they are only shown. */
  const [words, setWords] = useState<string | null>(null);
  const left = useRef(false);
  /** Keeps the words as they now stand; emptied, or the same, they stay as they were. */
  const keep = () => {
    if (left.current || words === null) return;
    left.current = true;
    const body = words.trim();
    if (body !== "" && body !== prayer.body) void changePrayer({ ...prayer, body });
    setWords(null);
  };
  const change = () => {
    left.current = false;
    setWords(prayer.body);
  };
  return (
    <li className="prayers-item">
      <div className="prayers-words">
        {words === null ? (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the pencil is the keyboard's way in
          <p className="prayers-body" onClick={change}>
            {prayer.body}
          </p>
        ) : (
          <input
            // biome-ignore lint/a11y/noAutofocus: the reader asked to change these words
            autoFocus
            className="prayers-field prayers-change"
            aria-label="The prayer’s words"
            maxLength={LONGEST}
            value={words}
            onChange={(event) => setWords(event.target.value)}
            onBlur={keep}
            onKeyDown={(event) => {
              if (event.key === "Enter") keep();
              // Escape leaves the words as they were.
              else if (event.key === "Escape") {
                left.current = true;
                setWords(null);
              }
            }}
          />
        )}
        <p className="prayers-meta">
          {answered === null
            ? `Added ${dayOf(prayer.created, now)}`
            : `Answered ${dayOf(answered, now)}, added ${dayOf(prayer.created, now)}`}
          {passage === null ? null : (
            <>
              {" · "}
              <button
                type="button"
                className="prayers-passage"
                onClick={() =>
                  void goTo({
                    book: passage.book,
                    chapter: passage.chapter,
                    verse: passage.verse,
                    to: passage.end_verse,
                  })
                }
              >
                {passageName(books, passage)}
              </button>
            </>
          )}
        </p>
      </div>
      <button
        type="button"
        className="prayers-action"
        aria-label="Change the words"
        title="Change the words"
        onClick={change}
      >
        <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="prayers-action"
        aria-label={answered === null ? "Mark answered" : "Still praying for it"}
        title={answered === null ? "Mark answered" : "Still praying for it"}
        onClick={() => void setAnswered(prayer.id, answered === null)}
      >
        {answered === null ? (
          <Check size={15} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Undo2 size={15} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className="prayers-action"
        aria-label="Take it off the list"
        title="Take it off the list"
        onClick={() => {
          void removePrayer(prayer.id);
          onTaken(prayer);
        }}
      >
        <X size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </li>
  );
}
