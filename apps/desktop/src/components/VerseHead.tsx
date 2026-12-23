import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { clearVerseSelection } from "../selection";
import { useStudy } from "../study";
import type { Book, Place } from "../types";
import { referenceName } from "./CommentaryPane";

const keyOf = ({ book, chapter, verse }: Place) => `${book} ${chapter}:${verse ?? ""}`;

/** A verse on its own. */
export interface OneVerse extends Place {
  verse: number;
}

export function verseName({ book, chapter, verse }: OneVerse, books: readonly Book[]): string {
  return referenceName({ book, chapter, verse, end_chapter: chapter, end_verse: verse }, books);
}

export interface StudiedVerse {
  /** The verse the pane is on. */
  at: OneVerse;
  /** Where the text has gone from here, while the pane stays; null while they are together. */
  away: OneVerse | null;
  /** Turns the pane to another verse of the chapter; the text stays. */
  step: (verse: number) => void;
  /** Sends the text to a passage; the pane stays, so the next one in its list can be read. */
  go: (to: Place) => void;
  /** Brings the text back to the pane's verse. */
  back: () => void;
  /** Brings the pane to the text's verse. */
  follow: () => void;
}

/**
 * The verse a study pane is on. It follows the text: the verse gone to or picked in it, or else
 * the first that was on screen when the pane was opened, or the chapter's first. A passage opened from the pane is the exception: the text
 * goes there and the pane keeps its verse, until the reader goes on from there or asks.
 */
export function useStudiedVerse(place: Place, onGo: (to: Place) => void): StudiedVerse {
  // Holds for as long as the text is at one of `on`.
  const [kept, setKept] = useState<{ at: OneVerse; on: string[]; gone: boolean } | null>(null);
  const here = keyOf(place);
  // Once the text has moved on, coming back to where it was does not bring the old verse back.
  useEffect(() => setKept((was) => (was?.on.includes(here) ? was : null)), [here]);
  const holds = kept?.on.includes(here) === true ? kept : null;
  const seen = useStudy(({ seen: at }) =>
    at?.book === place.book && at.chapter === place.chapter ? at.verse : undefined,
  );
  const reading: OneVerse = { ...place, verse: place.verse ?? seen ?? 1 };
  const at = holds?.at ?? reading;
  const send = (to: Place) => {
    setKept({ at, on: [here, keyOf(to)], gone: true });
    onGo(to);
    // A verse picked in the chapter would be taken for where the text is; a new one has none.
    if (to.book === place.book && to.chapter === place.chapter) clearVerseSelection();
  };
  return {
    at,
    away: holds?.gone === true && keyOf(at) !== here ? reading : null,
    step: (verse) =>
      setKept({
        at: { book: at.book, chapter: at.chapter, verse },
        on: [here],
        gone: holds?.gone ?? false,
      }),
    go: send,
    back: () => send(at),
    follow: () => setKept(null),
  };
}

/** The verse a study pane is on, with the ones before and after a press away. */
export function VerseHead({
  studied: { at, step },
  verses,
  books,
}: {
  studied: StudiedVerse;
  /** The verses of the chapter there is something to show for, in order. */
  verses: readonly number[];
  books: readonly Book[];
}) {
  const before = verses.filter((verse) => verse < at.verse).at(-1);
  const after = verses.find((verse) => verse > at.verse);
  const button = (label: string, to: number | undefined, Icon: typeof ChevronLeft) => (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      disabled={to === undefined}
      onClick={() => to !== undefined && step(to)}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
  return (
    <div className="verse-head">
      <h2 className="commentary-place">{verseName(at, books)}</h2>
      {button("Previous verse", before, ChevronLeft)}
      {button("Next verse", after, ChevronRight)}
    </div>
  );
}

/** Where the text has gone from the pane's verse, with the way back and the way on. */
export function VerseAway({
  studied: { at, away, back, follow },
  books,
}: {
  studied: StudiedVerse;
  books: readonly Book[];
}) {
  if (away === null) return null;
  return (
    <div className="verse-away">
      <button type="button" className="verse-away-way" onClick={back}>
        <ChevronLeft size={13} strokeWidth={2} aria-hidden="true" />
        Back to {verseName(at, books)}
      </button>
      <button type="button" className="verse-away-way" onClick={follow}>
        Turn to {verseName(away, books)}
      </button>
    </div>
  );
}
