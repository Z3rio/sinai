import { describe, expect, it } from "vitest";
import { type Block, type Inline, layoutChapter } from "./layout";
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
