import { invoke } from "@tauri-apps/api/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, CommentaryEntry, ModuleInfo } from "../types";
import { CommentaryPane, rangeName } from "./CommentaryPane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const commentaries: ModuleInfo[] = [
  {
    id: "jfb",
    name: "Jamieson, Fausset and Brown",
    abbreviation: "JFB",
    language: "en",
    license: "Public Domain",
    source: "CrossWire Bible Society (JFB)",
  },
  {
    id: "mhcc",
    name: "Matthew Henry's Concise Commentary",
    abbreviation: "MHCC",
    language: "en",
    license: "Public Domain",
    source: "CrossWire Bible Society (MHCC)",
  },
];

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2] },
  { code: "ISA", name: "Isaiah", group: "old_testament", chapters: [34] },
];

const entry = (
  chapter: number,
  verse: number,
  endVerse: number,
  nodes: CommentaryEntry["nodes"],
): CommentaryEntry => ({
  book: "GEN",
  chapter,
  verse,
  end_chapter: chapter,
  end_verse: endVerse,
  nodes,
});

const said: Record<string, CommentaryEntry[]> = {
  "mhcc GEN 1": [
    entry(1, 0, 0, [{ text: "Genesis is a name taken from the Greek." }]),
    entry(1, 1, 2, [{ text: "The first verse of the Bible gives us a satisfying account." }]),
    entry(1, 3, 5, [
      { text: "God said, Let there be light", marks: ["bold"] },
      { text: "; see " },
      {
        text: "Is 34:11",
        reference: { book: "ISA", chapter: 34, verse: 11, end_chapter: 34, end_verse: 11 },
      },
      { break: "paragraph" },
      { text: "Darkness would have been always upon fallen man." },
    ]),
  ],
  "jfb GEN 1": [
    entry(1, 2, 2, [
      { heading: "section", text: "Ge 1:2. The Earth." },
      { text: "2. the earth was without form and void--", marks: ["bold"] },
      { text: "or in confusion." },
    ]),
  ],
  "mhcc GEN 2": [entry(2, 1, 3, [{ text: "After six days, God ceased." }])],
};

beforeEach(() => {
  localStorage.clear();
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
    if (command === "list_commentaries") return commentaries;
    if (command === "commentary_chapter") {
      const { id, book, chapter } = args as { id: string; book: string; chapter: number };
      return said[`${id} ${book} ${chapter}`] ?? [];
    }
    throw new Error(`unexpected command ${command}`);
  });
});

describe("CommentaryPane", () => {
  it("shows Matthew Henry on the chapter first, with what each entry is on", async () => {
    render(<CommentaryPane place={{ book: "GEN", chapter: 1 }} onGo={() => {}} books={books} />);

    expect(await screen.findByText(/satisfying account/)).toBeInTheDocument();
    expect(screen.getByText("Genesis 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "MHCC" })).toHaveAttribute("aria-pressed", "true");
    const ranges = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(ranges).toEqual(["Introduction", "Verses 1\u20132", "Verses 3\u20135"]);
    // Nothing is marked while no verse is being read.
    expect(document.querySelector("[aria-current]")).toBeNull();
  });

  it("marks the entry on the verse being read, and follows the verse", async () => {
    const { rerender } = render(
      <CommentaryPane place={{ book: "GEN", chapter: 1, verse: 2 }} onGo={() => {}} />,
    );
    const first = (await screen.findByText(/satisfying account/)).closest("article");
    expect(first).toHaveAttribute("aria-current", "location");

    rerender(<CommentaryPane place={{ book: "GEN", chapter: 1, verse: 4 }} onGo={() => {}} />);
    const light = screen.getByText("God said, Let there be light").closest("article");
    expect(light).toHaveAttribute("aria-current", "location");
    expect(first).not.toHaveAttribute("aria-current");

    rerender(<CommentaryPane place={{ book: "GEN", chapter: 2, verse: 1 }} onGo={() => {}} />);
    expect(await screen.findByText("After six days, God ceased.")).toBeInTheDocument();
    expect(screen.queryByText(/satisfying account/)).toBeNull();
  });

  it("places a new chapter at once and glides within one", async () => {
    const scrollTo = vi.fn();
    HTMLElement.prototype.scrollTo = scrollTo;
    const { rerender } = render(
      <CommentaryPane place={{ book: "GEN", chapter: 1, verse: 4 }} onGo={() => {}} />,
    );
    await screen.findByText(/satisfying account/);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "auto" });

    rerender(<CommentaryPane place={{ book: "GEN", chapter: 1, verse: 1 }} onGo={() => {}} />);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "smooth" });

    // A verse the commentary is silent on leaves the pane where it is.
    const calls = scrollTo.mock.calls.length;
    rerender(<CommentaryPane place={{ book: "GEN", chapter: 1, verse: 9 }} onGo={() => {}} />);
    expect(scrollTo).toHaveBeenCalledTimes(calls);
  });

  it("switches to Jamieson-Fausset-Brown and remembers the choice", async () => {
    const user = userEvent.setup();
    const chosen = vi.fn();
    const { unmount } = render(
      <CommentaryPane
        place={{ book: "GEN", chapter: 1, verse: 2 }}
        onGo={() => {}}
        onCommentaryChange={chosen}
      />,
    );
    await user.click(await screen.findByRole("button", { name: "JFB" }));

    expect(await screen.findByText("2. the earth was without form and void--")).toHaveClass(
      "mark-bold",
    );
    expect(screen.getByRole("heading", { name: "Ge 1:2. The Earth." })).toBeInTheDocument();
    expect(chosen).toHaveBeenCalledWith("jfb");
    unmount();

    render(<CommentaryPane place={{ book: "GEN", chapter: 1 }} onGo={() => {}} />);
    expect(await screen.findByRole("button", { name: "JFB" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("turns references into links that go to the verse", async () => {
    const user = userEvent.setup();
    const go = vi.fn();
    render(<CommentaryPane place={{ book: "GEN", chapter: 1 }} onGo={go} books={books} />);

    const link = await screen.findByRole("button", { name: "Is 34:11" });
    expect(link).toHaveAttribute("title", "Isaiah 34:11");
    await user.click(link);
    expect(go).toHaveBeenCalledWith({ book: "ISA", chapter: 34, verse: 11 });
  });

  it("keeps paragraphs apart", async () => {
    render(<CommentaryPane place={{ book: "GEN", chapter: 1 }} onGo={() => {}} />);
    const light = (await screen.findByText("God said, Let there be light")).closest("article");
    expect(light?.querySelectorAll("p")).toHaveLength(2);
  });

  it("credits the commentary shown as public domain, with its source", async () => {
    render(<CommentaryPane place={{ book: "GEN", chapter: 1 }} onGo={() => {}} />);
    const credit = await screen.findByRole("contentinfo");
    expect(
      within(credit).getByText("Matthew Henry's Concise Commentary. In the public domain."),
    ).toBeInTheDocument();
    expect(within(credit).getByText("From CrossWire Bible Society (MHCC).")).toBeInTheDocument();
  });

  it("says so when the commentary has nothing on a chapter", async () => {
    render(
      <CommentaryPane
        place={{ book: "GEN", chapter: 2 }}
        onGo={() => {}}
        commentary="jfb"
        books={books}
      />,
    );
    expect(await screen.findByText("JFB has nothing on Genesis 2.")).toBeInTheDocument();
  });

  it("names introductions and ranges that cross a chapter", () => {
    const across: CommentaryEntry = { ...entry(1, 31, 3, []), end_chapter: 2 };
    expect(rangeName(across, 2)).toBe("1:31\u20132:3");
    expect(rangeName(entry(1, 31, 31, []), 1)).toBe("Verse 31");
    expect(rangeName({ ...entry(0, 0, 0, []) }, 1, books)).toBe("Introduction to Genesis");
  });
});
