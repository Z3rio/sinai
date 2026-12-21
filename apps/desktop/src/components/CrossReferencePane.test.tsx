import { invoke } from "@tauri-apps/api/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, Chapter, ChapterLinks, CrossReference } from "../types";
import { CrossReferencePane } from "./CrossReferencePane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2] },
  { code: "JER", name: "Jeremiah", group: "old_testament", chapters: [51] },
  { code: "PRO", name: "Proverbs", group: "old_testament", chapters: [8] },
  { code: "HEB", name: "Hebrews", group: "new_testament", chapters: [1, 11] },
];

const link = (verse: number, to: string, votes: number): CrossReference => {
  const [book = "", place = ""] = to.split(" ");
  const [chapter, range = ""] = place.split(":");
  const [first, last = first] = range.split("-");
  return {
    verse,
    to: {
      book,
      chapter: Number(chapter),
      verse: Number(first),
      end_chapter: Number(chapter),
      end_verse: Number(last),
    },
    votes,
  };
};

const genesis1: ChapterLinks = {
  info: {
    id: "cross-references",
    name: "Cross-references",
    abbreviation: "OpenBible",
    language: "zxx",
    license: "CC BY 4.0",
    source: "OpenBible.info Cross References, most from the Treasury of Scripture Knowledge",
  },
  links: [
    link(1, "HEB 11:3", 195),
    link(1, "JER 51:15", 92),
    link(1, "PRO 8:22-30", 79),
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((at) => link(2, `HEB 1:${at}`, 20 - at)),
  ],
};

const chapters: Record<string, Chapter> = {
  "HEB 11": {
    book: "HEB",
    chapter: 11,
    verses: [
      {
        number: 3,
        nodes: [{ text: "Through faith we understand that the worlds were framed." }],
      },
    ],
  },
  "JER 51": {
    book: "JER",
    chapter: 51,
    verses: [{ number: 15, nodes: [{ text: "He hath made the earth by his power." }] }],
  },
  "PRO 8": { book: "PRO", chapter: 8, verses: [] },
  "HEB 1": {
    book: "HEB",
    chapter: 1,
    verses: [1, 2, 3, 4, 5, 6, 7, 8].map((number) => ({
      number,
      nodes: [{ text: `Hebrews one, verse ${number}.` }],
    })),
  },
};

let installed: ChapterLinks | null = genesis1;

beforeEach(() => {
  installed = genesis1;
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
    const { book, chapter } = args as { book: string; chapter: number };
    if (command === "cross_references") {
      return book === "GEN" && chapter === 1 ? installed : { ...genesis1, links: [] };
    }
    if (command === "get_chapter") return chapters[`${book} ${chapter}`];
    throw new Error(`unexpected command ${command}`);
  });
});

describe("CrossReferencePane", () => {
  it("names a few passages for each verse, the most useful first, and opens a verse in full", async () => {
    const user = userEvent.setup();
    render(<CrossReferencePane place={{ book: "GEN", chapter: 1 }} onGo={vi.fn()} books={books} />);

    const first = (await screen.findByRole("button", { name: "Verse 1" })).closest("article");
    expect(first).not.toBeNull();
    const names = within(first as HTMLElement)
      .getAllByRole("button")
      .slice(1)
      .map((button) => button.textContent);
    expect(names).toEqual(["Hebrews 11:3", "Jeremiah 51:15", "Proverbs 8:22–30"]);
    // Nothing is open, so no passage's words are fetched yet.
    expect(screen.queryByText(/worlds were framed/)).toBeNull();

    // Verse 2 has eight: six by name, and the rest behind "2 more", which opens it.
    const second = screen.getByRole("button", { name: "Verse 2" }).closest("article");
    expect(within(second as HTMLElement).getAllByRole("button", { name: /^Hebrews/ })).toHaveLength(
      6,
    );
    await user.click(within(second as HTMLElement).getByRole("button", { name: "2 more" }));
    expect(screen.getByRole("button", { name: "Verse 2" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(await screen.findByText("Hebrews one, verse 8.")).toBeInTheDocument();
    expect(within(second as HTMLElement).getAllByRole("listitem")).toHaveLength(8);
  });

  it("opens the verse being read, with the words of each passage, and goes to one when pressed", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    const { rerender } = render(
      <CrossReferencePane place={{ book: "GEN", chapter: 1 }} onGo={onGo} books={books} />,
    );
    await screen.findByRole("button", { name: "Verse 1" });
    rerender(
      <CrossReferencePane
        place={{ book: "GEN", chapter: 1, verse: 1 }}
        onGo={onGo}
        books={books}
      />,
    );
    expect(screen.getByRole("button", { name: "Verse 1" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(
      await screen.findByText("Through faith we understand that the worlds were framed."),
    ).toBeInTheDocument();
    expect(screen.getByText("He hath made the earth by his power.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Proverbs 8:22–30" }));
    expect(onGo).toHaveBeenCalledWith({ book: "PRO", chapter: 8, verse: 22, to: 30 });

    // A press on the open verse closes it.
    await user.click(screen.getByRole("button", { name: "Verse 1" }));
    expect(screen.getByRole("button", { name: "Verse 1" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText(/worlds were framed/)).toBeNull();
  });

  it("credits where the links come from, and says when there are none", async () => {
    const { rerender } = render(
      <CrossReferencePane place={{ book: "GEN", chapter: 1 }} onGo={vi.fn()} books={books} />,
    );
    expect(
      await screen.findByText(
        "OpenBible.info Cross References, most from the Treasury of Scripture Knowledge. CC BY 4.0.",
      ),
    ).toBeInTheDocument();

    rerender(
      <CrossReferencePane place={{ book: "GEN", chapter: 2 }} onGo={vi.fn()} books={books} />,
    );
    expect(await screen.findByText("No cross-references from Genesis 2.")).toBeInTheDocument();
  });

  it("says so when the app has no cross-references", async () => {
    installed = null;
    render(<CrossReferencePane place={{ book: "GEN", chapter: 1 }} onGo={vi.fn()} books={books} />);
    expect(await screen.findByText("No cross-references are installed.")).toBeInTheDocument();
  });
});
