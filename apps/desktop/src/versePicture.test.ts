import { describe, expect, it } from "vitest";
import type { Verse } from "./types";
import { linesOf, pictureName, type Word, wordsOf } from "./versePicture";

const said = (word: Word) => word.map((piece) => piece.text).join("");

describe("the words of a verse's picture", () => {
  const verse: Verse = {
    number: 1,
    nodes: [
      { heading: "title", text: "A Psalm of David." },
      { text: "The " },
      { text: "LORD", marks: ["divine_name"] },
      { text: ", he " },
      { text: "is", marks: ["added"] },
      { note: "a footnote" },
      { text: " my" },
      { break: "line", level: 1 },
      { text: "shepherd;" },
    ],
  };

  it("leaves out headings and notes, and parts words at a line's end", () => {
    expect(wordsOf([verse]).map(said)).toEqual(["The", "Lord,", "he", "is", "my", "shepherd;"]);
  });

  it("keeps verses that follow one another apart", () => {
    const next: Verse = { number: 2, nodes: [{ text: "He maketh" }] };
    expect(wordsOf([verse, next]).map(said).slice(-3)).toEqual(["shepherd;", "He", "maketh"]);
  });

  it("sets the divine name in small capitals and added words in italics", () => {
    const words = wordsOf([verse]);
    expect(words[1]).toEqual([
      { text: "Lord", italic: false, capitals: true },
      { text: ",", italic: false, capitals: false },
    ]);
    expect(words[3]?.[0]?.italic).toBe(true);
  });
});

describe("the lines of a verse's picture", () => {
  const lines = (text: string, width: number) =>
    linesOf(wordsOf([{ number: 1, nodes: [{ text }] }]), width, 1, (word) => said(word).length).map(
      (line) => line.map(said).join(" "),
    );

  it("are no wider than they may be, and as even as they can be", () => {
    expect(lines("In the beginning was the Word", 13)).toEqual([
      "In the",
      "beginning",
      "was the Word",
    ]);
    expect(lines("should not perish, but have everlasting life", 27)).toEqual([
      "should not perish, but",
      "have everlasting life",
    ]);
  });

  it("do not leave one word alone at the end", () => {
    expect(lines("and the Word was God", 16)).toEqual(["and the", "Word was God"]);
  });

  it("give a word wider than the line one of its own", () => {
    expect(lines("a Mahershalalhashbaz b c", 6)).toEqual(["a", "Mahershalalhashbaz", "b c"]);
  });
});

it("names the file so that every system takes it", () => {
  expect(pictureName("Psalm 23:1\u20132")).toBe("Psalm-23.1-2.png");
  expect(pictureName("Första Moseboken 1:1")).toBe("Forsta-Moseboken-1.1.png");
});
