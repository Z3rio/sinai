import { invoke } from "@tauri-apps/api/core";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, Chapter, ChapterLinks, CrossReference, Place } from "../types";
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
  const verse = (number?: number) => ({
    book: "GEN",
    chapter: 1,
    ...(number === undefined ? {} : { verse: number }),
  });

  it("lists the passages of the verse being read, the most useful first, with their words", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <CrossReferencePane place={verse()} onGo={vi.fn()} books={books} />,
    );
    // No verse gone to yet: the chapter's first, and how to get to another.
    expect(await screen.findByText("3 places on the same thing")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Genesis 1:1" })).toBeInTheDocument();
    expect(screen.getByText(/press its number in the text/)).toBeInTheDocument();
    expect(await screen.findByText(/worlds were framed/)).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows.map((row) => row?.split(" ")[0])).toEqual(["Hebrews", "Jeremiah", "Proverbs"]);

    rerender(<CrossReferencePane place={verse(2)} onGo={vi.fn()} books={books} />);
    expect(screen.getByText("8 places on the same thing")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous verse" }));
    expect(screen.getByRole("heading", { name: "Genesis 1:1" })).toBeInTheDocument();

    rerender(<CrossReferencePane place={verse(5)} onGo={vi.fn()} books={books} />);
    expect(screen.getByText("No cross-references from this verse.")).toBeInTheDocument();
  });

  it("keeps the list while the reader goes through it, with the way back and the way on", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    const pane = (place: Place) => <CrossReferencePane place={place} onGo={onGo} books={books} />;
    const { rerender } = render(pane(verse(1)));
    await user.click(await screen.findByRole("button", { name: /^Hebrews 11:3/ }));
    const hebrews = { book: "HEB", chapter: 11, verse: 3 };
    expect(onGo).toHaveBeenCalledWith(hebrews);

    rerender(pane(hebrews));
    expect(screen.getByRole("heading", { name: "Genesis 1:1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Hebrews 11:3/ })).toHaveAttribute(
      "aria-current",
      "location",
    );
    await user.click(screen.getByRole("button", { name: "Back to Genesis 1:1" }));
    expect(onGo).toHaveBeenLastCalledWith(verse(1));
    rerender(pane(verse(1)));
    expect(screen.queryByRole("button", { name: /^Back to/ })).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Hebrews 11:3/ }));
    rerender(pane(hebrews));
    await user.click(screen.getByRole("button", { name: "Turn to Hebrews 11:3" }));
    expect(screen.getByRole("heading", { name: "Hebrews 11:3" })).toBeInTheDocument();

    // Any other move of the text is followed.
    rerender(pane(verse(2)));
    expect(screen.getByRole("heading", { name: "Genesis 1:2" })).toBeInTheDocument();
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
