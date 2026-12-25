import { StickyNote } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type TextLayout, useAppearance } from "../appearance";
import {
  type Block,
  type Inline,
  layoutChapter,
  layoutVerses,
  type VerseBlock,
  withoutSectionHeadings,
} from "../layout";
import { MARK_CLASS } from "../marks";
import { mark, moves, stroke } from "../motion";
import { nameKey, namesByWord, nameWords, useChapterNames, useNamesInText } from "../people";
import { useReader } from "../store";
import { smallCapitals } from "../text";
import type { Colour, HeadingKind, Location, Mention, NamedWord, Verse } from "../types";
import { PeoplePlacesCard } from "./PeoplePlacesCard";

const FOOTNOTE_LABELS = "abcdefghijklmnopqrstuvwxyz";
const CARD_WIDTH = 300;
const NAME_CARD_WIDTH = 340;
const EDGE = 12;
const NO_NAMES: ReadonlyMap<string, readonly (Mention | NamedWord)[]> = new Map();

/** A person or place being shown, tapped in the text, with where its name sits in the window. */
interface ShownName {
  id: string;
  left: number;
  width: number;
  top: number;
  above: boolean;
  /** The most the card can grow before it leaves the window. */
  room: number;
}

/** A footnote being shown, with where its marker sits in the window. */
interface ShownFootnote {
  id: number;
  text: string;
  left: number;
  top: number;
  above: boolean;
  /** Pinned open by a click, so it stays when the pointer leaves. */
  pinned: boolean;
}

/** A run of verses in the chapter, first and last. */
export interface VerseRange {
  from: number;
  to: number;
}

/** What the reader has put on the text: highlights, a selection and notes. */
export interface Markup {
  highlights: Readonly<Record<number, Colour>>;
  /** Verses selected by their numbers, waiting for something to be done with them. */
  selected: VerseRange | null;
  /** The verse each note starts at in this chapter, with the note's id. */
  noted: ReadonlyMap<number, string>;
  /** Verses the reader has made favourites. */
  favourites?: ReadonlySet<number>;
  /** The verse being read aloud. */
  speaking?: number | null;
  /** A verse number was clicked; with Shift held the selection runs on to it. */
  onVerse: (verse: number, extend: boolean) => void;
  onNote: (id: string) => void;
}

/** Verses jumped to, to mark. A new `key` is a new jump, which marks them afresh. */
export interface Focus extends VerseRange {
  key?: number;
}

const NO_MARKUP: Markup = {
  highlights: {},
  selected: null,
  noted: new Map(),
  onVerse: () => {},
  onNote: () => {},
};

/** Everything the parts of a chapter need to know to draw themselves. */
interface Context {
  /** Each footnote's place in reading order through the chapter: 0 is marked a, 1 is b… */
  order: ReadonlyMap<Inline, number>;
  verseOf: ReadonlyMap<Inline | VerseBlock, number>;
  /** The last piece of each verse's text, after which a note marker goes. */
  lastOf: ReadonlyMap<number, Inline>;
  focus: Focus | null;
  markup: Markup;
  /** Laid out in paragraphs, where each piece of text carries its verse's marks itself. */
  paragraphs: boolean;
  shown: ShownFootnote | null;
  /** The people and places named, by verse and Strong's number, or by verse and word. */
  names: ReadonlyMap<string, readonly (Mention | NamedWord)[]>;
  /** The names are found by the words themselves: the translation has no Strong's numbers. */
  byWord: boolean;
  show: (id: number, text: string, marker: HTMLElement, pinned: boolean) => void;
  hide: (id: number, evenIfPinned: boolean) => void;
}

/** How long after a chapter arrives its marks may still be coming with it, in ms. */
const ARRIVING = 600;

/** The parts of the text that carry a verse's marks: the verse, or its number and runs of words. */
const piecesOf = (box: HTMLElement, verse: number) =>
  Array.from(box.querySelectorAll<HTMLElement>(`[data-v="${verse}"]`)).filter(
    (piece) => !piece.matches(".footnote") && piece.querySelector(".verse-number") === null,
  );

const inRange = (range: VerseRange | null, verse: number | undefined) =>
  range !== null && verse !== undefined && verse >= range.from && verse <= range.to;

/** The data attributes that mark a verse, or a piece of one, for the stylesheet. */
function verseAttributes(context: Context, verse: number | undefined) {
  const colour = verse === undefined ? undefined : context.markup.highlights[verse];
  // Every other jump is marked "again", which starts the mark afresh even on the same verse.
  const again = (context.focus?.key ?? 0) % 2 === 1;
  return {
    "data-v": verse,
    "data-focus": inRange(context.focus, verse) ? (again ? "again" : "") : undefined,
    "data-selected": inRange(context.markup.selected, verse) ? "" : undefined,
    "data-highlight": colour,
    "data-favourite":
      verse !== undefined && context.markup.favourites?.has(verse) === true ? "" : undefined,
    "data-speaking": verse !== undefined && context.markup.speaking === verse ? "" : undefined,
  };
}

export function ChapterText({
  verses,
  layout = "paragraphs",
  focus = null,
  markup = NO_MARKUP,
  place = null,
  module,
}: {
  verses: readonly Verse[];
  layout?: TextLayout;
  focus?: Focus | null;
  markup?: Markup;
  /** The chapter shown. Given, the people and places its words name can be tapped. */
  place?: Location | null;
  /** The translation shown, when it is not the one being read. */
  module?: string | undefined;
}) {
  // Hidden headings are left out before the layout, so the text keeps its own paragraphs.
  const headings = useAppearance((state) => state.headings);
  const page = useMemo(() => {
    const shown = headings === "shown" ? verses : withoutSectionHeadings(verses);
    return layout === "verses"
      ? ({ layout, blocks: layoutVerses(shown) } as const)
      : ({ layout, blocks: layoutChapter(shown) } as const);
  }, [verses, layout, headings]);
  const [shown, setShown] = useState<ShownFootnote | null>(null);
  const showing = shown !== null;

  // The card is placed against the window, so it must not outlive a scroll of the text.
  useEffect(() => {
    if (!showing) return;
    const hide = () => setShown(null);
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [showing]);

  // A translation that numbers its words has its names found by their numbers; in one that
  // does not, the app has found the words that name them.
  const numbered = useMemo(
    () => verses.some((verse) => verse.nodes.some((node) => "strong" in node)),
    [verses],
  );
  const mentions = useChapterNames(numbered ? place : null, module);
  const words = useNamesInText(numbered ? null : place, module);
  const found = numbered ? mentions : words;
  const names = useMemo(
    () => (found === null || found.length === 0 ? NO_NAMES : namesByWord(found)),
    [found],
  );
  const scripture = useRef<HTMLDivElement>(null);
  const [named, setNamed] = useState<ShownName | null>(null);
  useTappedNames(scripture, names.size > 0, setNamed);

  // A highlight made while the chapter is read is drawn across its verses like a stroke of a
  // marker pen, one taken away is rubbed out the same way, and a new favourite's star pops
  // (reading.css). The marks a chapter arrives with are simply there.
  const { highlights, favourites } = markup;
  const before = useRef({ verses, highlights, favourites, at: 0 });
  useEffect(() => {
    const was = before.current;
    const arrived = was.verses === verses ? was.at : performance.now();
    before.current = { verses, highlights, favourites, at: arrived };
    const box = scripture.current;
    if (box === null || !moves() || performance.now() - arrived < ARRIVING) return;
    const drawn: HTMLElement[] = [];
    const rubbed = new Map<Colour, HTMLElement[]>();
    let made = 0;
    for (const { number } of verses) {
      const old = was.highlights[number];
      const now = highlights[number];
      if (old === undefined && now !== undefined) {
        drawn.push(...piecesOf(box, number));
        made++;
      } else if (old !== undefined && now === undefined) {
        rubbed.set(old, [...(rubbed.get(old) ?? []), ...piecesOf(box, number)]);
      }
    }
    if (made > 0) stroke(drawn, "data-painting", "", Math.min(360, 200 + 40 * (made - 1)));
    for (const [colour, pieces] of rubbed) stroke(pieces, "data-rubbed", colour, 120);
    const starred = [...(favourites ?? [])].filter((verse) => was.favourites?.has(verse) !== true);
    mark(
      starred.flatMap((verse) => piecesOf(box, verse)),
      "data-starred",
      "",
      400,
    );
  }, [verses, highlights, favourites]);

  const order = useMemo(() => {
    const found = new Map<Inline, number>();
    const runs: Inline[][] =
      page.layout === "verses"
        ? page.blocks.flatMap((block) =>
            block.kind === "verse" ? block.lines.map((line) => line.content) : [],
          )
        : page.blocks.flatMap((block) => ("content" in block ? [block.content] : []));
    for (const inline of runs.flat()) {
      if (inline.kind === "note") found.set(inline, found.size);
    }
    return found;
  }, [page]);

  // Which verse each piece of running text belongs to. A paragraph can start in the middle of
  // a verse, so the count carries on from block to block.
  const { verseOf, lastOf } = useMemo(() => {
    const verseOf = new Map<Inline | VerseBlock, number>();
    const lastOf = new Map<number, Inline>();
    let current = 0;
    for (const block of page.blocks) {
      if (block.kind === "verse") {
        current = block.number ?? current;
        verseOf.set(block, current);
        for (const line of block.lines) {
          for (const inline of line.content) {
            verseOf.set(inline, current);
            lastOf.set(current, inline);
          }
        }
      } else if ("content" in block) {
        for (const inline of block.content) {
          if (inline.kind === "verse") current = inline.number;
          verseOf.set(inline, current);
          lastOf.set(current, inline);
        }
      }
    }
    return { verseOf, lastOf };
  }, [page]);

  const context: Context = {
    order,
    verseOf,
    lastOf,
    focus,
    markup,
    paragraphs: page.layout === "paragraphs",
    shown,
    names,
    byWord: !numbered,
    show(id, text, marker, pinned) {
      const box = marker.getBoundingClientRect();
      const above = box.top > 140;
      const centred = box.left + box.width / 2 - CARD_WIDTH / 2;
      setShown({
        id,
        text,
        left: Math.max(EDGE, Math.min(centred, window.innerWidth - CARD_WIDTH - EDGE)),
        top: above ? box.top - 8 : box.bottom + 8,
        above,
        pinned,
      });
    },
    hide(id, evenIfPinned) {
      setShown((now) => (now?.id === id && (evenIfPinned || !now.pinned) ? null : now));
    },
  };

  return (
    <div ref={scripture} className="scripture" data-layout={page.layout}>
      {page.layout === "verses"
        ? page.blocks.map((block, index) => (
            // A chapter's blocks never change in place, so their position is a stable identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <VerseView key={index} block={block} context={context} />
          ))
        : page.blocks.map((block, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: as above
            <BlockView key={index} block={block} context={context} />
          ))}
      {shown === null
        ? null
        : createPortal(
            <div
              role="tooltip"
              className="note-card pop"
              style={{
                left: shown.left,
                top: shown.top,
                translate: shown.above ? "0 -100%" : undefined,
                transformOrigin: shown.above ? "bottom" : "top",
              }}
            >
              {shown.text}
            </div>,
            document.body,
          )}
      {named === null
        ? null
        : createPortal(
            <NameCard
              named={named}
              onClose={() => setNamed(null)}
              onGo={(at) => {
                setNamed(null);
                void useReader.getState().goTo(at);
              }}
            />,
            document.body,
          )}
    </div>
  );
}

/**
 * Opens the card of a person or place when their name in the text is tapped: not when the tap
 * ends a selection of words, which is for notes and highlights.
 */
function useTappedNames(
  scripture: RefObject<HTMLDivElement | null>,
  active: boolean,
  open: (named: ShownName | null) => void,
) {
  useEffect(() => {
    const element = scripture.current;
    if (!active || element === null) return;
    const tapped = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const name = event.target.closest<HTMLElement>("[data-name]");
      const id = name?.dataset.name?.split(" ")[0];
      if (name === null || name === undefined || id === undefined) return;
      const selection = window.getSelection();
      if (selection !== null && selection.rangeCount > 0 && !selection.isCollapsed) return;
      const box = name.getBoundingClientRect();
      const width = Math.min(NAME_CARD_WIDTH, window.innerWidth - EDGE * 2);
      const centred = box.left + box.width / 2 - width / 2;
      const below = window.innerHeight - box.bottom - EDGE - 8;
      const above = box.top - EDGE - 8;
      const upwards = above > below;
      open({
        id,
        width,
        left: Math.max(EDGE, Math.min(centred, window.innerWidth - width - EDGE)),
        top: upwards ? box.top - 8 : box.bottom + 8,
        above: upwards,
        room: Math.max(upwards ? above : below, 160),
      });
    };
    element.addEventListener("click", tapped);
    return () => element.removeEventListener("click", tapped);
  }, [scripture, active, open]);
}

/** The card of a tapped name, held against the window until it is closed, scrolled or left. */
function NameCard({
  named,
  onClose,
  onGo,
}: {
  named: ShownName;
  onClose: () => void;
  onGo: (at: { book: string; chapter: number; verse: number }) => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const inside = (target: EventTarget | null) =>
      target instanceof Node && card.current?.contains(target) === true;
    const away = (event: Event) => {
      if (!inside(event.target)) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    // A tap elsewhere closes it, though not the tap on a name that opens another.
    const pressed = (event: PointerEvent) => {
      if (inside(event.target)) return;
      if (event.target instanceof Element && event.target.closest("[data-name]")) return;
      onClose();
    };
    window.addEventListener("scroll", away, true);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", pressed, true);
    return () => {
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", pressed, true);
    };
  }, [onClose]);

  return (
    <div
      ref={card}
      role="dialog"
      aria-label="Person or place"
      className="name-card pop"
      style={{
        left: named.left,
        top: named.top,
        width: named.width,
        maxHeight: named.room,
        translate: named.above ? "0 -100%" : undefined,
        transformOrigin: named.above ? "bottom" : "top",
      }}
    >
      <PeoplePlacesCard id={named.id} onGo={onGo} onClose={onClose} />
    </div>
  );
}

function Heading({ level, text }: { level: HeadingKind; text: string }) {
  switch (level) {
    case "section":
      return <h2 className="scripture-section">{text}</h2>;
    case "title":
      return <p className="scripture-title">{text}</p>;
    // What the chapter is about: a lead under the title, set apart from the text.
    case "summary":
      return <p className="scripture-summary">{text}</p>;
  }
}

/** A verse on a line of its own, with its number standing in the margin beside it. */
function VerseView({ block, context }: { block: VerseBlock; context: Context }) {
  if (block.kind === "heading") return <Heading level={block.level} text={block.text} />;
  const verse = context.verseOf.get(block);
  const { number } = block;
  return (
    <div
      className="verse"
      data-opens={block.opens ? "" : undefined}
      {...verseAttributes(context, verse)}
    >
      {number === null ? (
        <span className="verse-label" />
      ) : (
        <button
          type="button"
          tabIndex={-1}
          className="verse-label"
          data-verse={number}
          aria-label={`Select verse ${number}`}
          onClick={(event) => context.markup.onVerse(number, event.shiftKey)}
        >
          {number}
        </button>
      )}
      <div>
        {block.lines.map((line, index) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: lines never change in place
            key={index}
            className={line.level > 0 ? "scripture-line" : "verse-prose"}
            data-level={line.level > 0 ? Math.min(line.level, 4) : undefined}
          >
            {line.content.map((inline, at) => renderInline(inline, at, context))}
          </p>
        ))}
      </div>
    </div>
  );
}

function BlockView({ block, context }: { block: Block; context: Context }) {
  switch (block.kind) {
    case "heading":
      return <Heading level={block.level} text={block.text} />;
    case "blank":
      return <div className="scripture-blank" aria-hidden="true" />;
    case "paragraph":
      return (
        <p className="scripture-paragraph">
          {block.content.map((inline, index) => renderInline(inline, index, context))}
        </p>
      );
    case "line":
      return (
        <p className="scripture-line" data-level={Math.min(block.level, 4)}>
          {block.content.map((inline, index) => renderInline(inline, index, context))}
        </p>
      );
  }
}

/** The mark after a verse that has a note of the reader's: it opens the note. */
function NoteMarker({ verse, context }: { verse: number; context: Context }) {
  const id = context.markup.noted.get(verse);
  if (id === undefined || context.lastOf.get(verse) === undefined) return null;
  return (
    <button
      type="button"
      className="note-marker"
      aria-label={`Your note on verse ${verse}`}
      onClick={() => context.markup.onNote(id)}
    >
      <StickyNote size={13} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

function renderInline(inline: Inline, index: number, context: Context): ReactNode {
  const key = `${inline.kind}-${index}`;
  const verse = context.verseOf.get(inline);
  // In paragraphs each piece carries its verse's marks; verse by verse the verse carries them.
  const marks = context.paragraphs ? verseAttributes(context, verse) : {};
  const marker =
    verse !== undefined && context.lastOf.get(verse) === inline ? (
      <NoteMarker key={`${key}-marker`} verse={verse} context={context} />
    ) : null;

  switch (inline.kind) {
    case "verse":
      return (
        <span key={key} data-v={inline.number}>
          {index > 0 ? " " : null}
          <sup className="verse-number" data-verse={inline.number} {...marks}>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Select verse ${inline.number}`}
              onClick={(event) => context.markup.onVerse(inline.number, event.shiftKey)}
            >
              {inline.number}
            </button>
          </sup>
        </span>
      );
    case "note": {
      const id = context.order.get(inline) ?? 0;
      const open = context.shown?.id === id;
      return [
        <button
          key={key}
          type="button"
          className="footnote"
          data-v={verse}
          aria-label={`Note: ${inline.text}`}
          aria-expanded={open}
          onPointerEnter={(event) => context.show(id, inline.text, event.currentTarget, false)}
          onPointerLeave={() => context.hide(id, false)}
          onFocus={(event) => context.show(id, inline.text, event.currentTarget, false)}
          onBlur={() => context.hide(id, true)}
          onClick={(event) =>
            open && context.shown?.pinned
              ? context.hide(id, true)
              : context.show(id, inline.text, event.currentTarget, true)
          }
        >
          {FOOTNOTE_LABELS[id % FOOTNOTE_LABELS.length]}
        </button>,
        marker,
      ];
    }
    case "text": {
      const className = inline.marks.map((mark) => MARK_CLASS[mark]).join(" ");
      const named = namedBy(inline.text, inline.strong, verse, context);
      return [
        <span
          key={key}
          className={className === "" ? undefined : className}
          data-strong={inline.strong.length > 0 ? inline.strong.join(" ") : undefined}
          data-name={named}
          {...marks}
        >
          {inline.marks.includes("divine_name")
            ? smallCapitals(inline.text)
            : context.byWord
              ? namedWords(inline.text, verse, context)
              : inline.text}
        </span>,
        marker,
      ];
    }
  }
}

/**
 * Who or what a word names, by its Strong's numbers in its verse: the ids, the one named most
 * often first. Only a capitalised word is a name; "house" in "the house of Millo" shares its
 * number with Beth-millo but is not tapped.
 */
function namedBy(
  text: string,
  strong: readonly string[],
  verse: number | undefined,
  context: Context,
) {
  if (verse === undefined || context.names.size === 0 || !capitalised(text)) return undefined;
  for (const number of strong) {
    const found = context.names.get(nameKey(verse, number));
    if (found !== undefined) return found.map((mention) => mention.id).join(" ");
  }
  return undefined;
}

/**
 * A run of text in a translation without Strong's numbers, with each word that names someone in
 * its verse made tappable, as the app found them.
 */
function namedWords(text: string, verse: number | undefined, context: Context): ReactNode {
  if (verse === undefined || context.names.size === 0) return text;
  const pieces: ReactNode[] = [];
  let from = 0;
  const words = nameWords(text);
  let joined = false;
  for (const [at, word] of words.entries()) {
    // A name that goes on in small letters after a hyphen (`Beth-shemesh`) is one word where
    // the app found it to be one, and two elsewhere (`Kristus-brev`).
    if (joined) {
      joined = false;
      continue;
    }
    const { start } = word;
    let { end } = word;
    const next = words[at + 1];
    if (
      next !== undefined &&
      text.slice(end, next.start) === "-" &&
      context.names.has(nameKey(verse, text.slice(start, next.end)))
    ) {
      end = next.end;
      joined = true;
    }
    const found = context.names.get(nameKey(verse, text.slice(start, end)));
    if (found === undefined) continue;
    if (start > from) pieces.push(text.slice(from, start));
    pieces.push(
      <span key={start} data-name={found.map((mention) => mention.id).join(" ")}>
        {text.slice(start, end)}
      </span>,
    );
    from = end;
  }
  if (pieces.length === 0) return text;
  if (from < text.length) pieces.push(text.slice(from));
  return pieces;
}

/** `Joseph`, not `house`, nor `LORD` in capitals. */
const capitalised = (text: string) => {
  const word = text.trim();
  return /^\p{Lu}/u.test(word) && /\p{Ll}/u.test(word);
};
