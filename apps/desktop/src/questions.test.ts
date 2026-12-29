import { describe, expect, it } from "vitest";
import { minutesOf, QUESTIONS, questionAfter, referenceOf, versesOf } from "./questions";

describe("the questions", () => {
  it("reads a verse reference, and throws at one that is none", () => {
    expect(referenceOf("MAT 25:46")).toEqual({
      book: "MAT",
      chapter: 25,
      verse: 46,
      end_chapter: 25,
      end_verse: 46,
    });
    expect(referenceOf("EPH 2:8-10")).toMatchObject({ verse: 8, end_verse: 10 });
    expect(() => referenceOf("Matthew 25:46")).toThrow("not a verse");
  });

  it.each(QUESTIONS.map((question) => [question.asks, question] as const))(
    "%s can be read, gives every side an answer and names its sources",
    (_, question) => {
      // Each verse is written as one, and stands once: a press on it is found again by its name.
      const verses = versesOf(question);
      for (const verse of [...verses, question.read.verse]) referenceOf(verse);
      expect(new Set(verses).size).toBe(verses.length);
      const views = question.pieces.flatMap((piece) => ("views" in piece ? piece.views : []));
      expect(views.length).toBeGreaterThan(1);
      expect(question.take.length).toBeGreaterThan(0);
      expect(question.sources.length).toBeGreaterThan(0);
      expect(minutesOf(question)).toBeLessThanOrEqual(8);
      // What is set in italics is closed again.
      expect(JSON.stringify(question).split("*").length % 2).toBe(1);
    },
  );

  it("leads from the last question to the first", () => {
    const last = QUESTIONS.at(-1);
    if (last === undefined) throw new Error("no questions");
    expect(questionAfter(last)).toBe(QUESTIONS[0]);
  });
});
