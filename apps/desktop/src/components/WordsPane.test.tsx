import { invoke } from "@tauri-apps/api/core";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, Chapter, LexiconEntries, LexiconEntry, Reference } from "../types";
import { WordsPane, wordsOf } from "./WordsPane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [3] },
];

const john3: Chapter = {
  book: "JHN",
  chapter: 3,
  verses: [
    {
      number: 16,
      nodes: [
        { text: "For", strong: ["G1063"] },
        { text: " " },
        { text: "God", strong: ["G2316"] },
        { text: " so " },
        { text: "loved", strong: ["G25"] },
        { text: " the world, that " },
        { text: "he", strong: ["G846"] },
        { text: " gave " },
        { text: "his", strong: ["G846"] },
        { text: " only begotten Son." },
      ],
    },
    {
      number: 17,
      nodes: [{ text: "For God sent not his Son into the world to condemn the world." }],
    },
  ],
};

const entry = (strong: string, lemma: string, definition: string): LexiconEntry => ({
  strong,
  lemma,
  transliteration: `${lemma}-said`,
  pronunciation: "",
  derivation: "",
  definition,
  renderings: "",
});

const strongs: LexiconEntries = {
  info: {
    id: "strongs",
    name: "Strong's Hebrew and Greek dictionaries",
    abbreviation: "Strong's",
    language: "en",
    license: "Public domain",
    source: "James Strong's dictionaries",
  },
  entries: [
    entry("G1063", "γάρ", "properly, assigning a reason"),
    entry("G2316", "θεός", "a deity"),
    {
      ...entry("G25", "ἀγαπάω", "to love"),
      derivation: "perhaps from ἄγαν",
      renderings: "(be-)love(-ed).",
    },
    entry("G846", "αὐτός", "the reflexive pronoun self"),
  ],
};

const at = (book: string, chapter: number, verse: number): Reference => ({
  book,
  chapter,
  verse,
  end_chapter: chapter,
  end_verse: verse,
});

let installed: LexiconEntries | null = strongs;

beforeEach(() => {
  installed = strongs;
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
    if (command === "get_chapter") return john3;
    if (command === "lexicon_entries") {
      const { numbers } = args as { numbers: string[] };
      return (
        installed && {
          ...installed,
          entries: installed.entries.filter((e) => numbers.includes(e.strong)),
        }
      );
    }
    if (command === "strong_verses") {
      return Array.from({ length: 30 }, (_, index) => at("JHN", 3, index + 1));
    }
    throw new Error(`unexpected command ${command}`);
  });
});

describe("wordsOf", () => {
  it("takes each number once, with every English word that renders it", () => {
    expect(wordsOf(john3.verses[0] as Chapter["verses"][number])).toEqual([
      { strong: "G1063", english: "For" },
      { strong: "G2316", english: "God" },
      { strong: "G25", english: "loved" },
      { strong: "G846", english: "he … his" },
    ]);
  });
});

describe("WordsPane", () => {
  it("opens the verse being read with its words, and a word with its whole entry and verses", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    render(
      <WordsPane
        place={{ book: "JHN", chapter: 3, verse: 16 }}
        onGo={onGo}
        books={books}
        translation="kjv"
      />,
    );

    expect(await screen.findByText("ἀγαπάω")).toHaveAttribute("lang", "grc");
    const loved = screen.getByRole("button", { name: /^loved/ });
    expect(screen.getByRole("button", { name: /^he … his/ })).toBeInTheDocument();
    // The verse not open shows its words.
    expect(screen.getByText(/For God sent not his Son/)).toBeInTheDocument();
    expect(screen.getByText("James Strong's dictionaries. Public domain.")).toBeInTheDocument();

    await user.click(loved);
    expect(loved).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("perhaps from ἄγαν")).toBeInTheDocument();
    expect(await screen.findByText("In 30 verses")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^John 3:/ })).toHaveLength(24);
    await user.click(screen.getByRole("button", { name: "6 more" }));
    expect(screen.getAllByRole("button", { name: /^John 3:/ })).toHaveLength(30);

    await user.click(screen.getByRole("button", { name: "John 3:5" }));
    expect(onGo).toHaveBeenCalledWith({ book: "JHN", chapter: 3, verse: 5 });
  });

  it("says when the words shown are not the translation's, and when there is no lexicon", async () => {
    installed = null;
    render(
      <WordsPane
        place={{ book: "JHN", chapter: 3, verse: 16 }}
        onGo={vi.fn()}
        books={books}
        translation="bsb"
      />,
    );
    expect(
      screen.getByText("The words are the King James Version's, which carry the numbers."),
    ).toBeInTheDocument();
    expect(await screen.findByText("No lexicon is installed.")).toBeInTheDocument();
  });
});
