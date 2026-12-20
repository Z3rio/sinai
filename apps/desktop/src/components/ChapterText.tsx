import { StickyNote } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { TextLayout } from "../appearance";
import { type Block, type Inline, layoutChapter, layoutVerses, type VerseBlock } from "../layout";
import { MARK_CLASS } from "../marks";
import { smallCapitals } from "../text";
import type { Colour, Verse } from "../types";

const FOOTNOTE_LABELS = "abcdefghijklmnopqrstuvwxyz";
const CARD_WIDTH = 300;
const EDGE = 12;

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
  show: (id: number, text: string, marker: HTMLElement, pinned: boolean) => void;
  hide: (id: number, evenIfPinned: boolean) => void;
}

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
}: {
  verses: readonly Verse[];
  layout?: TextLayout;
  focus?: Focus | null;
  markup?: Markup;
}) {
  const page = useMemo(
    () =>
      layout === "verses"
        ? ({ layout, blocks: layoutVerses(verses) } as const)
        : ({ layout, blocks: layoutChapter(verses) } as const),
    [verses, layout],
  );
  const [shown, setShown] = useState<ShownFootnote | null>(null);
  const showing = shown !== null;

  // The card is placed against the window, so it must not outlive a scroll of the text.
  useEffect(() => {
    if (!showing) return;
    const hide = () => setShown(null);
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [showing]);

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
    <div className="scripture" data-layout={page.layout}>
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
              }}
            >
              {shown.text}
            </div>,
            document.body,
          )}
    </div>
  );
}

function Heading({ level, text }: { level: "section" | "title"; text: string }) {
  return level === "section" ? (
    <h2 className="scripture-section">{text}</h2>
  ) : (
    <p className="scripture-title">{text}</p>
  );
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
      return [
        <span
          key={key}
          className={className === "" ? undefined : className}
          data-strong={inline.strong.length > 0 ? inline.strong.join(" ") : undefined}
          {...marks}
        >
          {inline.marks.includes("divine_name") ? smallCapitals(inline.text) : inline.text}
        </span>,
        marker,
      ];
    }
  }
}
