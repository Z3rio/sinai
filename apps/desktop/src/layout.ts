import type { ContentNode, HeadingKind, Mark, Verse } from "./types";

/** A piece of running text inside a block. */
export type Inline =
  | { kind: "verse"; number: number }
  | { kind: "text"; text: string; marks: Mark[]; strong: string[] }
  | { kind: "note"; text: string };

/** One unit of the laid-out chapter, rendered as its own element. */
export type Block =
  | { kind: "heading"; level: HeadingKind; text: string }
  | { kind: "paragraph"; content: Inline[] }
  | { kind: "line"; level: number; content: Inline[] }
  | { kind: "blank" };

type Flow = { kind: "paragraph" } | { kind: "line"; level: number };

/**
 * The verses without their section headings, for a reader who hides them. Titles that belong to
 * the text, as a psalm's, stay.
 */
export function withoutSectionHeadings(verses: readonly Verse[]): Verse[] {
  return verses.map((verse) => ({
    ...verse,
    nodes: verse.nodes.filter((node) => !("heading" in node && node.heading === "section")),
  }));
}

/**
 * Turns a chapter's verses into display blocks.
 *
 * Breaks and headings close the block in progress. A new block is only opened when text
 * arrives, so consecutive breaks never produce empty blocks, and a verse number always lands
 * next to the first words of its verse even when the verse begins with a break.
 */
export function layoutChapter(verses: readonly Verse[]): Block[] {
  const blocks: Block[] = [];
  let current: Extract<Block, { content: Inline[] }> | null = null;
  // The start of a chapter counts as the start of a paragraph.
  let flow: Flow = { kind: "paragraph" };

  const close = () => {
    current = null;
  };

  const append = (inline: Inline, verse: { pending: number | null }) => {
    if (current === null) {
      current =
        flow.kind === "line"
          ? { kind: "line", level: flow.level, content: [] }
          : { kind: "paragraph", content: [] };
      blocks.push(current);
    }
    if (verse.pending !== null) {
      current.content.push({ kind: "verse", number: verse.pending });
      verse.pending = null;
    }
    current.content.push(inline);
  };

  for (const verse of verses) {
    const state = { pending: verse.number as number | null };
    for (const node of verse.nodes) {
      handle(node, state);
    }
  }
  return blocks;

  function handle(node: ContentNode, state: { pending: number | null }) {
    if ("break" in node) {
      close();
      if (node.break === "blank") {
        if (blocks.length > 0 && blocks.at(-1)?.kind !== "blank") {
          blocks.push({ kind: "blank" });
        }
      } else if (node.break === "line") {
        flow = { kind: "line", level: Math.max(1, node.level) };
      } else {
        flow = { kind: "paragraph" };
      }
    } else if ("heading" in node) {
      close();
      blocks.push({ kind: "heading", level: node.heading, text: node.text });
    } else if ("note" in node) {
      append({ kind: "note", text: node.note }, state);
    } else {
      append(
        { kind: "text", text: node.text, marks: node.marks ?? [], strong: node.strong ?? [] },
        state,
      );
    }
  }
}

/** One line of a verse: prose at level 0, poetry at the level its line break gave. */
export interface VerseLine {
  level: number;
  content: Inline[];
}

/** One unit of a chapter laid out verse by verse. */
export type VerseBlock =
  | { kind: "heading"; level: HeadingKind; text: string }
  | {
      kind: "verse";
      /** Null for the rest of a verse that a heading interrupted. */
      number: number | null;
      /** A paragraph or stanza starts here, so the verse stands a little apart. */
      opens: boolean;
      lines: VerseLine[];
    };

/**
 * Turns a chapter's verses into one block per verse, each starting on its own line.
 *
 * Paragraphs are kept as a wider gap before the verse that opens one, and poetry keeps its
 * line breaks and indents inside the verse.
 */
export function layoutVerses(verses: readonly Verse[]): VerseBlock[] {
  const blocks: VerseBlock[] = [];
  let level = 0;
  // The start of a chapter counts as the start of a paragraph.
  let opens = true;

  for (const verse of verses) {
    let row: Extract<VerseBlock, { kind: "verse" }> | null = null;
    let line: VerseLine | null = null;
    let numbered = false;

    const append = (inline: Inline) => {
      if (row === null) {
        row = { kind: "verse", number: numbered ? null : verse.number, opens, lines: [] };
        numbered = true;
        blocks.push(row);
      }
      if (line === null) {
        line = { level, content: [] };
        row.lines.push(line);
      }
      opens = false;
      line.content.push(inline);
    };

    for (const node of verse.nodes) {
      if ("break" in node) {
        line = null;
        if (node.break === "line") {
          level = Math.max(1, node.level);
        } else {
          if (node.break === "paragraph") level = 0;
          opens = true;
        }
      } else if ("heading" in node) {
        row = null;
        line = null;
        blocks.push({ kind: "heading", level: node.heading, text: node.text });
      } else if ("note" in node) {
        append({ kind: "note", text: node.note });
      } else {
        append({
          kind: "text",
          text: node.text,
          marks: node.marks ?? [],
          strong: node.strong ?? [],
        });
      }
    }
  }
  return blocks;
}
