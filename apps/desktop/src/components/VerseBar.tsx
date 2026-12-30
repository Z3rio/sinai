import type { RefObject } from "react";
import { verseLink } from "../address";
import { wayToShare } from "../api";
import { isLearning, LONGEST } from "../byHeart";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { namesOnPage } from "../people";
import { localDate } from "../progress";
import { type Selection, verseLabel, versesAsText, versesIn } from "../selection";
import type { Book, Chapter, Colour, ModuleInfo } from "../types";
import { namesLabel, showNames } from "./ContextMenu";
import { SelectionBar } from "./SelectionBar";
import { usePicture } from "./VersePicture";

/** The bar over the verses picked in a chapter, on its page or in the listening view. */
export function VerseBar({
  selection,
  page,
  measure,
  clear,
  chapter,
  highlights,
  favourites,
  info,
  books,
}: {
  selection: Selection;
  /** The text the verses are in, which knows whom it names. */
  page: RefObject<HTMLElement | null>;
  /** Where the verses are on screen now. */
  measure: () => DOMRect | null;
  /** Lets go of the verses, once something was done with them. */
  clear: () => void;
  chapter: Chapter;
  highlights: Readonly<Record<number, Colour>>;
  favourites: ReadonlySet<number>;
  info: ModuleInfo;
  books: readonly Book[];
}) {
  const { from, to } = selection;
  const names = namesOnPage(page.current, from, to);
  const location = { book: chapter.book, chapter: chapter.chapter };
  const reference = `${chapterBook(books, location.book)} ${location.chapter}:${verseLabel(from, to)}`;
  const text = () => versesAsText(chapter.verses, from, to, reference);
  const favourite = allFavourite(favourites, from, to);
  const share = wayToShare();
  const deck = useNotes((state) => state.progress.byHeart);
  const passage = { ...location, verse: from, end_chapter: location.chapter, end_verse: to };
  const learning = isLearning(deck, passage);
  const { highlight, startNote, setFavourite, addByHeart, removeByHeart } = useNotes.getState();
  return (
    <SelectionBar
      label={verseLabel(from, to)}
      pick={selection.byKeys === true ? selection : null}
      namesLabel={namesLabel(names)}
      onNames={(anchor, byKeys) => showNames(names, anchor, byKeys)}
      current={sharedColour(highlights, from, to)}
      highlighted={anyHighlighted(highlights, from, to)}
      measure={measure}
      onHighlight={(colour) => {
        void highlight(location, from, to, colour);
        clear();
      }}
      onNote={() => {
        void startNote(passage);
        clear();
      }}
      byHeart={to - from < LONGEST ? learning : null}
      onByHeart={() => {
        void (learning ? removeByHeart(passage) : addByHeart(passage, localDate(Date.now())));
        clear();
      }}
      favourite={favourite}
      onFavourite={() => {
        void setFavourite(location, from, to, !favourite);
        clear();
      }}
      onCopy={() => {
        void navigator.clipboard?.writeText(text());
        clear();
      }}
      onPicture={() => {
        usePicture.getState().show({
          ...location,
          reference,
          translation: info.name,
          verses: versesIn(chapter.verses, from, to),
        });
        clear();
      }}
      onShare={
        share === null
          ? undefined
          : () => {
              const url = verseLink(info, books, location, from);
              // Turned back from the system's sheet: nothing was sent, and nothing is wrong.
              share({ title: reference, text: text(), ...(url && { url }) }).catch(() => {});
              clear();
            }
      }
    />
  );
}

/** The colour all of verses `from` to `to` are highlighted in, if they share one. */
function sharedColour(
  highlights: Readonly<Record<number, Colour>>,
  from: number,
  to: number,
): Colour | null {
  const first = highlights[from];
  if (first === undefined) return null;
  for (let verse = from + 1; verse <= to; verse++) {
    if (highlights[verse] !== first) return null;
  }
  return first;
}

function allFavourite(favourites: ReadonlySet<number>, from: number, to: number) {
  for (let verse = from; verse <= to; verse++) {
    if (!favourites.has(verse)) return false;
  }
  return true;
}

function anyHighlighted(highlights: Readonly<Record<number, Colour>>, from: number, to: number) {
  for (let verse = from; verse <= to; verse++) {
    if (highlights[verse] !== undefined) return true;
  }
  return false;
}
