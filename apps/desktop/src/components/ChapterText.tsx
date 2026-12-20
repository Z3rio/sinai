import { type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { TextLayout } from "../appearance";
import { type Block, type Inline, layoutChapter, layoutVerses, type VerseBlock } from "../layout";
import { MARK_CLASS } from "../marks";
import { smallCapitals } from "../text";
import type { Verse } from "../types";

const NOTE_LABELS = "abcdefghijklmnopqrstuvwxyz";
const CARD_WIDTH = 300;
const EDGE = 12;

/** A footnote being shown, with where its marker sits in the window. */
interface ShownNote {
  id: number;
  text: string;
  left: number;
  top: number;
  above: boolean;
  /** Pinned open by a click, so it stays when the pointer leaves. */
  pinned: boolean;
}

/** The verses brought into view by a jump, first and last. */
export interface VerseRange {
  from: number;
  to: number;
}

interface Notes {
  /** Each footnote's place in reading order through the chapter: 0 is marked a, 1 is b… */
  order: ReadonlyMap<Inline, number>;
  /** Whether a piece of text belongs to a verse that was jumped to. */
  focused: (inline: Inline) => boolean;
  shown: ShownNote | null;
  show: (id: number, text: string, marker: HTMLElement, pinned: boolean) => void;
  hide: (id: number, evenIfPinned: boolean) => void;
}

export function ChapterText({
  verses,
  layout = "paragraphs",
  focus = null,
}: {
  verses: readonly Verse[];
  layout?: TextLayout;
  focus?: VerseRange | null;
}) {
  const page = useMemo(
    () =>
      layout === "verses"
        ? ({ layout, blocks: layoutVerses(verses) } as const)
        : ({ layout, blocks: layoutChapter(verses) } as const),
    [verses, layout],
  );
  const [shown, setShown] = useState<ShownNote | null>(null);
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
  const verseOf = useMemo(() => {
    const found = new Map<Inline | VerseBlock, number>();
    let current = 0;
    for (const block of page.blocks) {
      if (block.kind === "verse") {
        current = block.number ?? current;
        found.set(block, current);
      } else if ("content" in block) {
        for (const inline of block.content) {
          if (inline.kind === "verse") current = inline.number;
          found.set(inline, current);
        }
      }
    }
    return found;
  }, [page]);
  const within = (number: number | undefined) =>
    focus !== null && number !== undefined && number >= focus.from && number <= focus.to;

  const notes: Notes = {
    order,
    focused: (inline) => within(verseOf.get(inline)),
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
            <VerseView
              // A chapter's blocks never change in place, so their position is a stable identity.
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              key={index}
              block={block}
              notes={notes}
              focused={within(verseOf.get(block))}
            />
          ))
        : page.blocks.map((block, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: as above
            <BlockView key={index} block={block} notes={notes} />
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
function VerseView({
  block,
  notes,
  focused,
}: {
  block: VerseBlock;
  notes: Notes;
  focused: boolean;
}) {
  if (block.kind === "heading") return <Heading level={block.level} text={block.text} />;
  return (
    <div
      className="verse"
      data-opens={block.opens ? "" : undefined}
      data-focus={focused ? "" : undefined}
    >
      <span className="verse-label" data-verse={block.number ?? undefined}>
        {block.number}
      </span>
      <div>
        {block.lines.map((line, index) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: lines never change in place
            key={index}
            className={line.level > 0 ? "scripture-line" : "verse-prose"}
            data-level={line.level > 0 ? Math.min(line.level, 4) : undefined}
          >
            {line.content.map((inline, at) => renderInline(inline, at, notes))}
          </p>
        ))}
      </div>
    </div>
  );
}

function BlockView({ block, notes }: { block: Block; notes: Notes }) {
  switch (block.kind) {
    case "heading":
      return <Heading level={block.level} text={block.text} />;
    case "blank":
      return <div className="scripture-blank" aria-hidden="true" />;
    case "paragraph":
      return (
        <p className="scripture-paragraph">
          {block.content.map((inline, index) => renderInline(inline, index, notes))}
        </p>
      );
    case "line":
      return (
        <p className="scripture-line" data-level={Math.min(block.level, 4)}>
          {block.content.map((inline, index) => renderInline(inline, index, notes))}
        </p>
      );
  }
}

function renderInline(inline: Inline, index: number, notes: Notes): ReactNode {
  const key = `${inline.kind}-${index}`;
  switch (inline.kind) {
    case "verse":
      return (
        <span key={key}>
          {index > 0 ? " " : null}
          <sup
            className="verse-number"
            data-verse={inline.number}
            data-focus={notes.focused(inline) ? "" : undefined}
          >
            {inline.number}
          </sup>
        </span>
      );
    case "note": {
      const id = notes.order.get(inline) ?? 0;
      const open = notes.shown?.id === id;
      return (
        <button
          key={key}
          type="button"
          className="footnote"
          aria-label={`Note: ${inline.text}`}
          aria-expanded={open}
          onPointerEnter={(event) => notes.show(id, inline.text, event.currentTarget, false)}
          onPointerLeave={() => notes.hide(id, false)}
          onFocus={(event) => notes.show(id, inline.text, event.currentTarget, false)}
          onBlur={() => notes.hide(id, true)}
          onClick={(event) =>
            open && notes.shown?.pinned
              ? notes.hide(id, true)
              : notes.show(id, inline.text, event.currentTarget, true)
          }
        >
          {NOTE_LABELS[id % NOTE_LABELS.length]}
        </button>
      );
    }
    case "text": {
      const className = inline.marks.map((mark) => MARK_CLASS[mark]).join(" ");
      return (
        <span
          key={key}
          className={className === "" ? undefined : className}
          data-strong={inline.strong.length > 0 ? inline.strong.join(" ") : undefined}
          data-focus={notes.focused(inline) ? "" : undefined}
        >
          {inline.marks.includes("divine_name") ? smallCapitals(inline.text) : inline.text}
        </span>
      );
    }
  }
}
