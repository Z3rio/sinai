import { describe, expect, it } from "vitest";
import {
  type Block,
  type Inline,
  layoutChapter,
  layoutVerses,
  withoutSectionHeadings,
} from "./layout";
import type { Verse } from "./types";

const text = (value: string): Inline => ({ kind: "text", text: value, marks: [], strong: [] });
const verse = (number: number): Inline => ({ kind: "verse", number });

describe("layoutChapter", () => {
  it("keeps a prose paragraph going across verses until the next break", () => {
    const verses: Verse[] = [
      { number: 1, nodes: [{ break: "paragraph" }, { text: "In the beginning was the Word." }] },
      { number: 2, nodes: [{ text: "The same was in the beginning with God." }] },
      { number: 3, nodes: [{ break: "paragraph" }, { text: "All things were made by him." }] },
    ];

    expect(layoutChapter(verses)).toEqual<Block[]>([
      {
        kind: "paragraph",
        content: [
          verse(1),
          text("In the beginning was the Word."),
          verse(2),
          text("The same was in the beginning with God."),
        ],
      },
      { kind: "paragraph", content: [verse(3), text("All things were made by him.")] },
    ]);
  });

  it("splits a verse when a break falls in the middle of it", () => {
    const verses: Verse[] = [
      {
        number: 5,
        nodes: [{ text: "And he said, " }, { break: "paragraph" }, { text: "Follow me." }],
      },
    ];

    expect(layoutChapter(verses)).toEqual<Block[]>([
      { kind: "paragraph", content: [verse(5), text("And he said, ")] },
      { kind: "paragraph", content: [text("Follow me.")] },
    ]);
  });

  it("lays out poetry as lines with their indent levels and keeps stanza gaps", () => {
    const verses: Verse[] = [
      {
        number: 1,
        nodes: [
          { break: "line", level: 1 },
          { text: "The ", strong: ["H3068"] },
          { text: "LORD", marks: ["divine_name"] },
          { text: " is my shepherd;" },
          { break: "line", level: 2 },
          { text: "I shall not want." },
        ],
      },
      {
        number: 2,
        nodes: [
          { break: "blank" },
          { break: "line", level: 1 },
          { text: "He maketh me to lie down" },
        ],
      },
    ];

    expect(layoutChapter(verses)).toEqual<Block[]>([
      {
        kind: "line",
        level: 1,
        content: [
          verse(1),
          { kind: "text", text: "The ", marks: [], strong: ["H3068"] },
          { kind: "text", text: "LORD", marks: ["divine_name"], strong: [] },
          text(" is my shepherd;"),
        ],
      },
      { kind: "line", level: 2, content: [text("I shall not want.")] },
      { kind: "blank" },
      { kind: "line", level: 1, content: [verse(2), text("He maketh me to lie down")] },
    ]);
  });

  it("puts headings between blocks and the verse number after them", () => {
    const verses: Verse[] = [
      {
        number: 1,
        nodes: [
          { heading: "title", text: "A Psalm of David." },
          { break: "line", level: 1 },
          { text: "The LORD is my shepherd;" },
        ],
      },
      {
        number: 2,
        nodes: [
          { heading: "section", text: "The Good Shepherd" },
          { break: "paragraph" },
          { text: "He leadeth me." },
          { note: "Heb. waters of quietness." },
        ],
      },
    ];

    expect(layoutChapter(verses)).toEqual<Block[]>([
      { kind: "heading", level: "title", text: "A Psalm of David." },
      { kind: "line", level: 1, content: [verse(1), text("The LORD is my shepherd;")] },
      { kind: "heading", level: "section", text: "The Good Shepherd" },
      {
        kind: "paragraph",
        content: [
          verse(2),
          text("He leadeth me."),
          { kind: "note", text: "Heb. waters of quietness." },
        ],
      },
    ]);
  });

  it("treats a chapter that starts without a break as starting a paragraph", () => {
    const verses: Verse[] = [
      { number: 1, nodes: [{ text: "Paul, a servant of Jesus Christ," }] },
      { number: 2, nodes: [{ text: "(Which he had promised afore)" }] },
    ];

    expect(layoutChapter(verses)).toEqual<Block[]>([
      {
        kind: "paragraph",
        content: [
          verse(1),
          text("Paul, a servant of Jesus Christ,"),
          verse(2),
          text("(Which he had promised afore)"),
        ],
      },
    ]);
  });

  it("drops empty blocks between consecutive breaks", () => {
    const verses: Verse[] = [
      {
        number: 1,
        nodes: [
          { break: "blank" },
          { break: "paragraph" },
          { break: "paragraph" },
          { text: "Amen." },
        ],
      },
    ];

    expect(layoutChapter(verses)).toEqual<Block[]>([
      { kind: "paragraph", content: [verse(1), text("Amen.")] },
    ]);
  });
});

describe("layoutVerses", () => {
  it("gives every verse its own block and marks the ones that open a paragraph", () => {
    const blocks = layoutVerses([
      { number: 1, nodes: [{ text: "One." }] },
      { number: 2, nodes: [{ text: "Two." }, { break: "paragraph" }] },
      { number: 3, nodes: [{ text: "Three." }] },
    ]);

    expect(blocks.map((block) => block.kind === "verse" && [block.number, block.opens])).toEqual([
      [1, true],
      [2, false],
      [3, true],
    ]);
  });

  it("keeps the lines and indents of poetry inside the verse", () => {
    const [verse] = layoutVerses([
      {
        number: 1,
        nodes: [
          { break: "line", level: 1 },
          { text: "The LORD is my shepherd;" },
          { break: "line", level: 2 },
          { text: "I shall not want." },
        ],
      },
    ]);

    expect(verse).toMatchObject({
      kind: "verse",
      number: 1,
      lines: [{ level: 1 }, { level: 2 }],
    });
  });

  it("puts a heading before its verse and never numbers a verse twice", () => {
    const blocks = layoutVerses([
      {
        number: 1,
        nodes: [
          { heading: "title", text: "A Psalm of David." },
          { text: "First half," },
          { heading: "section", text: "Second part" },
          { text: "second half." },
        ],
      },
    ]);

    expect(blocks.map((block) => (block.kind === "verse" ? block.number : block.text))).toEqual([
      "A Psalm of David.",
      1,
      "Second part",
      null,
    ]);
  });

  it("keeps a chapter's summary as a heading of its own kind, in either layout", () => {
    const verses: Verse[] = [
      {
        number: 1,
        nodes: [
          { heading: "summary", text: "Syndafallet." },
          { break: "paragraph" },
          { text: "Men ormen var listigare." },
        ],
      },
    ];
    const summary = { kind: "heading", level: "summary", text: "Syndafallet." };

    expect(layoutChapter(verses)[0]).toEqual(summary);
    expect(layoutVerses(verses)[0]).toEqual(summary);
    expect(layoutVerses(verses)[1]).toMatchObject({ kind: "verse", number: 1, opens: true });
  });
});

describe("withoutSectionHeadings", () => {
  it("leaves out section headings, so a paragraph runs on under one that is hidden", () => {
    const verses: Verse[] = [
      { number: 1, nodes: [{ break: "paragraph" }, { text: "Then was Jesus led up." }] },
      {
        number: 2,
        nodes: [{ heading: "section", text: "Fasting" }, { text: " And when he had fasted." }],
      },
      { number: 3, nodes: [{ heading: "title", text: "A Psalm." }, { text: " The LORD." }] },
    ];
    const hidden = withoutSectionHeadings(verses);
    expect(hidden[1]?.nodes).toEqual([{ text: " And when he had fasted." }]);
    expect(hidden[2]?.nodes).toEqual(verses[2]?.nodes);
    // Shown, the heading starts a paragraph of its own; hidden, verse 2 runs on in verse 1's.
    expect(layoutChapter(verses).filter((block) => block.kind === "paragraph")).toHaveLength(3);
    expect(layoutChapter(hidden).filter((block) => block.kind === "paragraph")).toHaveLength(2);
  });
});
