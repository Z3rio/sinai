import { type ReactNode, useMemo } from "react";
import { type Block, type Inline, layoutChapter } from "../layout";
import { smallCapitals } from "../text";
import type { Mark, Verse } from "../types";

const MARK_CLASS: Record<Mark, string> = {
  added: "mark-added",
  divine_name: "mark-divine-name",
  words_of_jesus: "mark-words-of-jesus",
  foreign: "mark-foreign",
};

const NOTE_LABELS = "abcdefghijklmnopqrstuvwxyz";

/** Hands out footnote markers a, b, c… in reading order through the chapter. */
interface NoteCounter {
  count: number;
}

export function ChapterText({ verses }: { verses: readonly Verse[] }) {
  const blocks = useMemo(() => layoutChapter(verses), [verses]);
  const notes: NoteCounter = { count: 0 };

  return (
    <div className="scripture">
      {blocks.map((block, index) => (
        // A chapter's blocks never change in place, so their position is a stable identity.
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <BlockView key={index} block={block} notes={notes} />
      ))}
    </div>
  );
}

function BlockView({ block, notes }: { block: Block; notes: NoteCounter }) {
  switch (block.kind) {
    case "heading":
      return block.level === "section" ? (
        <h2 className="scripture-section">{block.text}</h2>
      ) : (
        <p className="scripture-title">{block.text}</p>
      );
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

function renderInline(inline: Inline, index: number, notes: NoteCounter): ReactNode {
  const key = `${inline.kind}-${index}`;
  switch (inline.kind) {
    case "verse":
      return (
        <span key={key}>
          {index > 0 ? " " : null}
          <sup className="verse-number" data-verse={inline.number}>
            {inline.number}
          </sup>
        </span>
      );
    case "note": {
      const label = NOTE_LABELS[notes.count % NOTE_LABELS.length];
      notes.count += 1;
      return (
        <sup key={key} className="footnote" title={inline.text}>
          {label}
          <span className="sr-only">Note: {inline.text}</span>
        </sup>
      );
    }
    case "text": {
      const className = inline.marks.map((mark) => MARK_CLASS[mark]).join(" ");
      return (
        <span
          key={key}
          className={className === "" ? undefined : className}
          data-strong={inline.strong.length > 0 ? inline.strong.join(" ") : undefined}
        >
          {inline.marks.includes("divine_name") ? smallCapitals(inline.text) : inline.text}
        </span>
      );
    }
  }
}
