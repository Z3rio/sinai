import { describe, expect, it } from "vitest";
import { bookChoices, initials, nextQuestion, pickVerse } from "./quiz";
import type { Book, Chapter } from "./types";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2] },
  { code: "EXO", name: "Exodus", group: "old_testament", chapters: [1] },
  { code: "PSA", name: "Psalms", group: "old_testament", chapters: [23] },
  { code: "MAT", name: "Matthew", group: "new_testament", chapters: [5] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [3] },
  { code: "ROM", name: "Romans", group: "new_testament", chapters: [8] },
];

const read = (...places: string[]) =>
  places.map((place) => {
    const [book = "", chapter = "1"] = place.split(" ");
    return { book, chapter: Number(chapter), read: 1 };
  });

const john3: Chapter = {
  book: "JHN",
  chapter: 3,
  verses: [
    { number: 15, nodes: [{ text: "That whosoever believeth in him." }] },
    {
      number: 16,
      nodes: [
        { heading: "section", text: "For God So Loved the World" },
        {
          text: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
        },
      ],
    },
    {
      number: 17,
      nodes: [{ text: "For God sent not his Son into the world to condemn the world." }],
    },
  ],
};

/** Numbers to stand in for chance, used in turn. */
const chances =
  (...values: number[]) =>
  () =>
    values.length > 1 ? (values.shift() as number) : (values[0] ?? 0);

describe("initials", () => {
  it("keeps the first letter of each word and the marks around it", () => {
    expect(initials("For God so loved the world, that he gave")).toBe("F G s l t w, t h g");
    expect(initials("(for the LORD’s sake) and Beth-el.")).toBe("(f t L s) a B.");
  });
});

describe("bookChoices", () => {
  it("offers the right book and three others, those read from first", () => {
    const choices = bookChoices("JHN", books, read("JHN 3", "PSA 23", "ROM 8"), chances(0.5));
    expect(choices).toHaveLength(4);
    expect(new Set(choices).size).toBe(4);
    expect(choices).toContain("JHN");
    expect(choices).toContain("PSA");
    expect(choices).toContain("ROM");
    // The fourth is of the same testament, since no other book has been read.
    expect(choices.filter((code) => ["MAT"].includes(code))).toHaveLength(1);
  });
});

describe("pickVerse", () => {
  it("picks a verse long enough to tell its book by, without its heading", () => {
    expect(pickVerse(john3, chances(0))).toEqual({
      verse: 16,
      text: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
    });
    expect(pickVerse(john3, chances(0.99))?.verse).toBe(17);
  });
});

describe("nextQuestion", () => {
  const load = async (book: string, chapter: number) => {
    if (book === "JHN" && chapter === 3) return john3;
    throw `${book} ${chapter} is not here`;
  };

  it("asks which book a verse of a chapter read is from", async () => {
    const question = await nextQuestion(books, read("JHN 3"), [], load, chances(0));
    expect(question).toMatchObject({
      kind: "book",
      place: { book: "JHN", chapter: 3, verse: 16, to: 16 },
    });
    expect(question?.kind === "book" && question.choices).toContain("JHN");
  });

  it("asks for a favourite by heart, from the start of its passage, a verse or two of it", async () => {
    const favourites = [15, 16, 17].map((verse) => ({ book: "JHN", chapter: 3, verse, added: 1 }));
    // Chance says: a favourite this time, and the last of them.
    const question = await nextQuestion(books, read("JHN 3"), favourites, load, chances(0, 0.9));
    expect(question).toMatchObject({
      kind: "heart",
      place: { book: "JHN", chapter: 3, verse: 15, to: 16 },
    });
    expect(question?.text).toMatch(
      /^That whosoever believeth in him\. For God so loved .* life\.$/,
    );
  });

  it("asks nothing when no chapter read is in the translation", async () => {
    expect(await nextQuestion(books, read("GEN 1"), [], load, chances(0))).toBeNull();
  });
});
