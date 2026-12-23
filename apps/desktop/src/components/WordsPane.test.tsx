import { invoke } from "@tauri-apps/api/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStudy } from "../study";
import type { Book, Chapter, LexiconEntries, LexiconEntry, WordStudy } from "../types";
import { renderingsOf } from "./WordPage";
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
      derivation: "perhaps from ἄγαν (or compare G5689 ἐφοράω-said);",
      renderings: "(be-)love(-ed).",
    },
    entry("G846", "αὐτός", "the reflexive pronoun self"),
  ],
};

const love: WordStudy = {
  info: strongs.info,
  entry: strongs.entries.find((one) => one.strong === "G25") as LexiconEntry,
  related: [entry("G5689", "ἐφοράω", "to look at"), entry("G26", "ἀγάπη", "love, affection")],
  uses: [
    { book: "GEN", chapter: 1, verse: 1, words: ["Love"] },
    { book: "JHN", chapter: 3, verse: 16, words: ["loved"] },
    ...Array.from({ length: 12 }, (_, index) => ({
      book: "JHN",
      chapter: 3,
      verse: index + 18,
      words: ["love", "love"],
    })),
  ],
};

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
    if (command === "word_study") {
      const { number, module } = args as { number: string; module: string };
      expect(module).toBe("kjv");
      return number === "G25"
        ? love
        : { ...love, entry: entry(number, "", ""), related: [], uses: [] };
    }
    throw new Error(`unexpected command ${command}`);
  });
});

describe("wordsOf", () => {
  it("gives every stretch of the verse in its order, punctuation with the word before it", () => {
    const verse = {
      number: 1,
      nodes: [
        { text: "God", strong: ["G2316"] },
        { text: ", " },
        { text: "loved", strong: ["G25"] },
        { text: "; (that " },
        { text: "is", marks: ["added" as const] },
        { text: " he)." },
      ],
    };
    expect(wordsOf(verse)).toEqual([
      { english: "God,", strong: "G2316" },
      { english: "loved;", strong: "G25" },
      { english: "(that" },
      { english: "is", added: true },
      { english: "he)." },
    ]);
  });
});

describe("renderingsOf", () => {
  it("counts a way of putting a word whatever its capitals, written as it most often is", () => {
    expect(renderingsOf(love.uses)).toEqual([
      { name: "love", count: 25 },
      { name: "loved", count: 1 },
    ]);
  });
});

describe("WordsPane", () => {
  const verse16 = { book: "JHN", chapter: 3, verse: 16 };

  it("turns from a psalm's title, which only some translations count, to its first words", async () => {
    // The chapter's words begin at verse 16 here, as a psalm's begin at 3 in Svenska 1917.
    render(
      <WordsPane
        place={{ ...verse16, verse: 1 }}
        onGo={vi.fn()}
        books={books}
        translation="swe1917"
      />,
    );
    expect(await screen.findByRole("heading", { name: "John 3:16" })).toBeInTheDocument();
    expect(await screen.findByText("ἀγαπάω")).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith("get_chapter", {
      book: "JHN",
      chapter: 3,
      module: "kjv",
      counted_as: "swe1917",
    });
  });

  it("lays out the verse being read word by word, each with the original over its English", async () => {
    const { rerender } = render(
      <WordsPane place={verse16} onGo={vi.fn()} books={books} translation="kjv" />,
    );
    expect(await screen.findByText("ἀγαπάω")).toHaveAttribute("lang", "grc");
    expect(screen.getByRole("heading", { name: "John 3:16" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /loved$/ })).toHaveTextContent(
      "ἀγαπάωἀγαπάω-saidloved",
    );
    // English with no word behind it is not pressed.
    expect(screen.queryByRole("button", { name: /the world/ })).toBeNull();
    expect(screen.getByText("the world, that")).toBeInTheDocument();
    expect(screen.queryByText(/King James Version/)).toBeNull();
    expect(screen.getByText("James Strong's dictionaries. Public domain.")).toBeInTheDocument();

    // The next verse is a press away, and the text's own next verse is followed.
    await userEvent.click(screen.getByRole("button", { name: "Next verse" }));
    expect(screen.getByRole("heading", { name: "John 3:17" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next verse" })).toBeDisabled();
    rerender(
      <WordsPane
        place={{ ...verse16, verse: 17 }}
        onGo={vi.fn()}
        books={books}
        translation="kjv"
      />,
    );
    rerender(<WordsPane place={verse16} onGo={vi.fn()} books={books} translation="kjv" />);
    expect(screen.getByRole("heading", { name: "John 3:16" })).toBeInTheDocument();
  });

  it("starts at the verse on screen as it was opened where none is picked", async () => {
    useStudy.setState({ seen: { book: "JHN", chapter: 3, verse: 17 } });
    const { rerender } = render(<WordsPane place={{ book: "JHN", chapter: 3 }} onGo={vi.fn()} />);
    expect(await screen.findByRole("heading", { name: "JHN 3:17" })).toBeInTheDocument();
    rerender(<WordsPane place={{ book: "GEN", chapter: 1 }} onGo={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "GEN 1:1" })).toBeInTheDocument();
    useStudy.setState({ seen: null });
  });

  it("opens a word to its study: its origin, kin, renderings and books, which narrow its verses", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    render(<WordsPane place={verse16} onGo={onGo} books={books} translation="kjv" />);
    await user.click(await screen.findByRole("button", { name: /loved$/ }));

    expect(screen.getByRole("heading", { name: "ἀγαπάω" })).toBeInTheDocument();
    expect(await screen.findByText("Used 26 times, in 2 books")).toBeInTheDocument();
    expect(screen.getByText("14 verses")).toBeInTheDocument();
    // The number in the origin is the word itself, a way to it.
    expect(screen.getByText(/perhaps from ἄγαν/)).toHaveTextContent(
      "perhaps from ἄγαν (or compare ἐφοράω-said)",
    );

    await user.click(screen.getByRole("button", { name: "loved 1" }));
    expect(screen.getByText("One verse with “loved”")).toBeInTheDocument();
    const verse = screen.getByRole("button", { name: /^John 3:16/ });
    expect(await within(verse).findByText("loved")).toHaveProperty("tagName", "MARK");
    await user.click(verse);
    expect(onGo).toHaveBeenCalledWith(verse16);

    await user.click(screen.getByRole("button", { name: "Show all" }));
    await user.click(screen.getByRole("button", { name: /^Genesis/, pressed: false }));
    expect(screen.getByText("One verse in Genesis")).toBeInTheDocument();
  });

  it("goes from one word to another, and back the same way", async () => {
    const user = userEvent.setup();
    render(<WordsPane place={verse16} onGo={vi.fn()} books={books} translation="kjv" />);
    await user.click(await screen.findByRole("button", { name: /loved$/ }));
    await user.click(await screen.findByRole("button", { name: /^ἀγάπη/ }));
    expect(screen.getByRole("heading", { name: "ἀγάπη" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to ἀγαπάω" }));
    expect(screen.getByRole("heading", { name: "ἀγαπάω" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to John 3:16" }));
    expect(screen.getByRole("heading", { name: "John 3:16" })).toBeInTheDocument();
  });

  it("says when the words shown are not the translation's, and when there is no lexicon", async () => {
    const { unmount } = render(
      <WordsPane place={verse16} onGo={vi.fn()} books={books} translation="bsb" />,
    );
    expect(await screen.findByText(/The English is the King James Version's/)).toBeInTheDocument();
    unmount();
    installed = null;
    render(<WordsPane place={verse16} onGo={vi.fn()} books={books} translation="bsb" />);
    expect(await screen.findByText("No lexicon is installed.")).toBeInTheDocument();
  });
});
