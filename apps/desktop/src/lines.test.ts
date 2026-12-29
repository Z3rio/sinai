import { beforeAll, describe, expect, it } from "vitest";
import { linesOf, loadLines, spokenText, wordsBegun } from "./lines";
import { startIndex } from "./speech";
import type { Verse } from "./types";

const verse = (number: number, nodes: Verse["nodes"]): Verse => ({ number, nodes });

describe("what is read", () => {
  it("reads the words and leaves out headings, footnotes and verse numbers", () => {
    const psalm = verse(1, [
      { heading: "title", text: "A Psalm of David." },
      { break: "line", level: 1 },
      { text: "The " },
      { text: "LORD", marks: ["divine_name"] },
      { text: " is my shepherd;" },
      { note: "Or, feedeth me." },
      { break: "line", level: 2 },
      { text: "I shall not want." },
    ]);
    expect(spokenText(psalm)).toBe("The Lord is my shepherd; I shall not want.");
  });

  it("does not read a chapter's summary as part of its first verse", () => {
    const first = verse(1, [
      { heading: "summary", text: "Syndafallet." },
      { break: "paragraph" },
      { text: "Men ormen var listigare." },
    ]);
    expect(spokenText(first)).toBe("Men ormen var listigare.");
  });

  it("joins words split by a footnote without a space", () => {
    expect(spokenText(verse(1, [{ text: "beginning" }, { note: "a" }, { text: ", and" }]))).toBe(
      "beginning, and",
    );
  });

  it("skips verses with nothing to say and starts at the verse asked for, or the next", () => {
    const queue = linesOf([
      verse(1, [{ text: "One." }]),
      verse(2, [{ heading: "section", text: "Two" }]),
      verse(3, [{ text: "Three." }]),
    ]);
    expect(queue).toEqual([
      { verse: 1, text: "One.", shown: "One.", who: null },
      { verse: 3, text: "Three.", shown: "Three.", who: null },
    ]);
    expect(startIndex(queue, 1)).toBe(0);
    expect(startIndex(queue, 2)).toBe(1);
    expect(startIndex(queue, 3)).toBe(1);
    expect(startIndex(queue, 99)).toBe(0);
  });
});

// ---------- Which voice ----------

describe("who says it", () => {
  beforeAll(async () => {
    expect(await loadLines("kjv")).toBe(true);
    expect(await loadLines("kjv")).toBe(false);
  });

  const eden = [
    verse(9, [
      { text: "And the " },
      { text: "LORD", marks: ["divine_name"] },
      { text: " God called unto Adam, and said unto him, Where art thou?" },
    ]),
    verse(10, [
      {
        text: "And he said, I heard thy voice in the garden, and I was afraid, because I was naked; ",
      },
      { text: "and I hid myself." },
    ]),
  ];

  it("splits a verse where the speaker changes, and keeps how it is written", () => {
    const lines = linesOf(eden, "kjv", { book: "GEN", chapter: 3 });
    expect(lines.map((line) => [line.verse, line.who?.name ?? "", line.shown])).toEqual([
      [9, "", "And the LORD God called unto Adam, and said unto him,"],
      [9, "God", "Where art thou?"],
      [10, "", "And he said,"],
      [
        10,
        "Adam",
        "I heard thy voice in the garden, and I was afraid, because I was naked; and I hid myself.",
      ],
    ]);
    expect(lines[0]?.text).toBe("And the Lord God called unto Adam, and said unto him,");
    expect(lines[1]?.who?.voice).not.toBe(lines[3]?.who?.voice);
  });

  it("follows the words of a verse where the list it is made from does not", () => {
    const said = (book: string, chapter: number, number: number, text: string) =>
      linesOf([verse(number, [{ text }])], "kjv", { book, chapter }).map((line) => [
        line.who?.name ?? "",
        line.text,
      ]);
    expect(
      said(
        "ISA",
        53,
        11,
        "He shall see of the travail of his soul, and shall be satisfied: by his knowledge shall my righteous servant justify many; for he shall bear their iniquities.",
      ),
    ).toEqual([
      ["", "He shall see of the travail of his soul, and shall be satisfied:"],
      [
        "God",
        "by his knowledge shall my righteous servant justify many; for he shall bear their iniquities.",
      ],
    ]);
    expect(
      said(
        "AMO",
        8,
        2,
        "And he said, Amos, what seest thou? And I said, A basket of summer fruit.",
      ),
    ).toEqual([
      ["", "And he said,"],
      ["God", "Amos, what seest thou?"],
      ["", "And I said, A basket of summer fruit."],
    ]);
    expect(
      said(
        "JHN",
        11,
        8,
        "His disciples say unto him, Master, the Jews of late sought to stone thee; and goest thou thither again?",
      ),
    ).toEqual([
      ["", "His disciples say unto him,"],
      [
        "The disciples",
        "Master, the Jews of late sought to stone thee; and goest thou thither again?",
      ],
    ]);
    expect(
      said(
        "JHN",
        11,
        31,
        "The Jews then which were with her in the house, and comforted her, when they saw Mary, that she rose up hastily and went out, followed her, saying, She goeth unto the grave to weep there.",
      ),
    ).toEqual([
      [
        "",
        "The Jews then which were with her in the house, and comforted her, when they saw Mary, that she rose up hastily and went out, followed her, saying,",
      ],
      ["The Jews", "She goeth unto the grave to weep there."],
    ]);
    expect(
      said(
        "ACT",
        9,
        6,
        "And he trembling and astonished said, Lord, what wilt thou have me to do? And the Lord said unto him, Arise, and go into the city, and it shall be told thee what thou must do.",
      ),
    ).toEqual([
      ["", "And he trembling and astonished said,"],
      ["Paul", "Lord, what wilt thou have me to do?"],
      ["", "And the Lord said unto him,"],
      ["Jesus", "Arise, and go into the city, and it shall be told thee what thou must do."],
    ]);
    const sent =
      "And forasmuch as Lydda was nigh to Joppa, and the disciples had heard that Peter was there, they sent unto him two men, desiring him that he would not delay to come to them.";
    expect(said("ACT", 9, 38, sent)).toEqual([["", sent]]);
  });

  it("gives John the Baptist and Peter, who meet in Matthew 14, each a voice of his own", () => {
    const spoken = linesOf(
      [
        verse(4, [{ text: "For John said unto him, It is not lawful for thee to have her." }]),
        verse(17, [
          { text: "And they say unto him, We have here but five loaves, and two fishes." },
        ]),
        verse(28, [
          {
            text: "And Peter answered him and said, Lord, if it be thou, bid me come unto thee on the water.",
          },
        ]),
      ],
      "kjv",
      { book: "MAT", chapter: 14 },
    ).flatMap(({ who }) => (who === null ? [] : [who]));
    expect(spoken.map(({ name }) => name)).toEqual(["John the Baptist", "The disciples", "Peter"]);
    expect(new Set(spoken.map(({ voice }) => voice)).size).toBe(3);
  });

  it("is the narrator throughout where no one has said who speaks", async () => {
    expect(await loadLines("swe1917")).toBe(false);
    const lines = linesOf(eden, "swe1917", { book: "GEN", chapter: 3 });
    expect(lines.map((line) => line.who)).toEqual([null, null]);
  });
});

describe("the words as they are heard", () => {
  it("counts a word from when it begins, and gives a sentence's end its pause", () => {
    const words = ["Jesus", "wept.", "Then", "said", "the", "Jews,"];
    expect(wordsBegun(words, 0)).toBe(1);
    expect(wordsBegun(words, 1)).toBe(6);
    // Half-way through the time is still in the pause after "wept.".
    expect(wordsBegun(words, 0.45)).toBe(2);
  });
});
