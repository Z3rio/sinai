import { describe, expect, it } from "vitest";
import capability from "../../src-tauri/capabilities/default.json";
import {
  findQuestions,
  minutesOf,
  QUESTIONS,
  questionAfter,
  questionBy,
  questionsOf,
  referenceOf,
  versesOf,
} from ".";

const ids = (typed: string) => findQuestions(typed).map(({ id }) => id);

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
      expect(question.take).toHaveLength(3);
      expect(question.sources.length).toBeGreaterThan(0);
      expect(minutesOf(question)).toBeLessThanOrEqual(9);
      // What is set in italics is closed again, and every link leads to a question.
      const all = JSON.stringify(question);
      expect(all.split("*").length % 2).toBe(1);
      for (const [, id = ""] of all.matchAll(/\]\(([^)]*)\)/g)) {
        expect(questionBy(id)?.id).toBe(id);
        expect(id).not.toBe(question.id);
      }
    },
  );

  it("has videos that the desktop app may open in the browser", () => {
    // What is not on the shell's list does nothing when pressed, and says nothing.
    expect(JSON.stringify(capability)).toContain("https://www.youtube.com/watch?v=*");
  });

  it("has a name of its own for every question", () => {
    expect(new Set(QUESTIONS.map(({ id }) => id)).size).toBe(QUESTIONS.length);
  });

  it("leads on to the next question not read, going round", () => {
    const [first, second, third] = QUESTIONS;
    const last = QUESTIONS.at(-1);
    if (!first || !second || !third || !last) throw new Error("too few questions");
    expect(questionAfter(first, new Set())).toBe(second);
    expect(questionAfter(first, new Set([second.id]))).toBe(third);
    expect(questionAfter(last, new Set([first.id]))).toBe(second);
    // All read: simply the next.
    expect(questionAfter(first, new Set(QUESTIONS.map(({ id }) => id)))).toBe(second);
  });

  it("finds a question however it is asked", () => {
    expect(ids("what is hell?")).toEqual(["hell"]);
    expect(ids("purgatory")).toEqual(["death"]);
    expect(ids("why do bad things happen to good people")).toEqual(["suffering"]);
    expect(ids("Does God exist")).toEqual(["god"]);
    // Small words, a letter or two and words of other things find nothing.
    expect(ids("what is the")).toEqual([]);
    expect(ids("je")).toEqual([]);
    expect(ids("hell frogs")).toEqual([]);
  });

  it("knows the questions a chapter is part of", () => {
    expect(questionsOf("LUK", 16).map(({ id }) => id)).toEqual(["hell"]);
    expect(questionsOf("1CO", 1).map(({ id }) => id)).toEqual(["churches"]);
    expect(questionsOf("LEV", 13)).toEqual([]);
  });
});
