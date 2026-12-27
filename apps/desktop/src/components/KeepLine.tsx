import { Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import * as api from "../api";
import { spokenText } from "../lines";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import type { Book, Location } from "../types";
import { Modal } from "./Modal";

/**
 * A line of a finished chapter to keep: the chapter one is being picked from, asked for on the
 * chapter's moment (Finished.tsx), and the verse just kept, which the word about it can take back
 * (Heard.tsx).
 */
export const useKeepLine = create<{
  from: Location | null;
  kept: (Location & { verse: number }) | null;
}>(() => ({ from: null, kept: null }));

/**
 * The verses of a finished chapter, to keep one of: a press makes it a favourite, which Yours
 * lists. It is a list of its own, so it is the same however the text is laid out, and over the
 * listening view and a film too.
 */
export function KeepLine({ books, from }: { books: readonly Book[]; from: Location }) {
  const [lines, setLines] = useState<{ verse: number; text: string }[]>([]);
  const favourites = useNotes((state) => state.progress.favourites);
  const kept = useMemo(
    () =>
      new Set(
        favourites
          .filter((one) => one.book === from.book && one.chapter === from.chapter)
          .map((one) => one.verse),
      ),
    [favourites, from],
  );
  useEffect(() => {
    let wanted = true;
    void api.getChapter(from.book, from.chapter).then(
      ({ verses }) => {
        if (!wanted) return;
        // As it is written, the divine name too; a verse this translation leaves out has no words.
        const said = verses.map((verse) => ({
          verse: verse.number,
          text: spokenText(verse, (name) => name),
        }));
        setLines(said.filter(({ text }) => text !== ""));
      },
      (error) => useNotes.setState({ problem: api.errorMessage(error) }),
    );
    return () => {
      wanted = false;
    };
  }, [from]);
  const close = () => useKeepLine.setState({ from: null });
  const keep = (verse: number) => {
    // One that is a favourite already stays as it is, with nothing to take back.
    if (kept.has(verse)) return close();
    void useNotes.getState().setFavourite(from, verse, verse, true);
    useKeepLine.setState({ from: null, kept: { ...from, verse } });
  };
  return (
    <Modal label="A line to keep" className="heard-window keep-line" onClose={close}>
      <h2 className="heard-title">
        Keep a line from {chapterBook(books, from.book)} {from.chapter}
      </h2>
      <p className="settings-words">
        Press the verse you want to come back to. It is kept among your favourites, in Yours.
      </p>
      <ol className="keep-line-verses">
        {lines.map(({ verse, text }) => (
          <li key={verse}>
            <button type="button" onClick={() => keep(verse)}>
              {/* The spaces are for a screen reader, which reads the row in one breath. */}
              <span className="keep-line-number">{verse}</span>{" "}
              <span className="keep-line-text">{text}</span>
              {kept.has(verse) ? (
                <>
                  {" "}
                  <Star
                    className="keep-line-kept"
                    size={14}
                    strokeWidth={1.75}
                    fill="currentColor"
                    aria-hidden="true"
                  />
                  <span className="sr-only">A favourite already</span>
                </>
              ) : null}
            </button>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
