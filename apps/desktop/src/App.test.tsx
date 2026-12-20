import { invoke } from "@tauri-apps/api/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { useAppearance } from "./appearance";
import { initialState, useReader } from "./store";
import type { Book, Chapter, ModuleInfo } from "./types";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i);

const info: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: range(1, 50) },
  { code: "LUK", name: "Luke", group: "new_testament", chapters: range(1, 24) },
  { code: "JHN", name: "John", group: "new_testament", chapters: range(1, 21) },
  { code: "TOB", name: "Tobit", group: "deuterocanon", chapters: range(1, 14) },
];

const chapters: Record<string, Chapter> = {
  "JHN 1": {
    book: "JHN",
    chapter: 1,
    verses: [
      {
        number: 1,
        nodes: [
          { break: "paragraph" },
          { text: "In", strong: ["G1722"] },
          { text: " the beginning was the Word." },
        ],
      },
      {
        number: 2,
        nodes: [
          { text: "The same " },
          { text: "was", marks: ["added"] },
          { text: " in the beginning with God." },
          { note: "Or, from the first." },
        ],
      },
    ],
  },
  "JHN 2": {
    book: "JHN",
    chapter: 2,
    verses: [{ number: 1, nodes: [{ text: "And the third day there was a marriage." }] }],
  },
};

const mockedInvoke = vi.mocked(invoke);

function serveModule() {
  mockedInvoke.mockImplementation(async (command, args) => {
    if (command === "module_info") return info;
    if (command === "list_books") return books;
    if (command === "get_chapter") {
      const { book, chapter } = args as { book: string; chapter: number };
      const found = chapters[`${book} ${chapter}`];
      if (found === undefined) throw `${book} ${chapter} is not in this module`;
      return found;
    }
    throw `unknown command ${command}`;
  });
}

describe("App", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
    useAppearance
      .getState()
      .set({ theme: "system", look: "inset", layout: "verses", width: "medium" });
    localStorage.clear();
    useReader.setState(initialState);
  });

  it("opens on John 1 with the text, its marks and the book list", async () => {
    serveModule();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
    expect(screen.getByTitle("King James Version")).toHaveTextContent("KJV");
    expect(screen.getByText("In")).toHaveAttribute("data-strong", "G1722");
    expect(screen.getByText("was")).toHaveClass("mark-added");
    expect(screen.getByRole("button", { name: "Note: Or, from the first." })).toHaveClass(
      "footnote",
    );
    expect(mockedInvoke).toHaveBeenCalledWith("get_chapter", { book: "JHN", chapter: 1 });

    const sidebar = screen.getByRole("navigation", { name: "Books" });
    expect(within(sidebar).getByText("Genesis")).toBeInTheDocument();
    // The Apocrypha starts collapsed.
    expect(within(sidebar).queryByText("Tobit")).not.toBeInTheDocument();
    expect(within(sidebar).getByRole("button", { name: "John 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("moves to the next chapter and offers the previous book's last chapter", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole("button", { name: "Previous chapter: Luke 24" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next chapter: John 2" }));

    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
    expect(await screen.findByText("And the third day there was a marriage.")).toBeInTheDocument();
  });

  it("jumps to a typed place from the palette and remembers it for next time", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "John 1" });

    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox", { name: "Book and chapter" }), "jn 2");
    expect(screen.getByRole("option", { name: /John 2/ })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await screen.findByText("And the third day there was a marriage.");
    expect(localStorage.getItem("bible.location")).toBe('{"book":"JHN","chapter":2}');
  });

  it("opens where the reader stopped last time", async () => {
    localStorage.setItem("bible.location", '{"book":"JHN","chapter":2}');
    serveModule();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("shows a footnote when its marker is pressed", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "Note: Or, from the first." }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Or, from the first.");
  });

  it("lets the reader choose how the text is laid out and how wide it runs", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const word = await screen.findByText("In");
    expect(word.closest(".scripture")).toHaveAttribute("data-layout", "verses");
    expect(word.closest(".verse")?.querySelector(".verse-label")).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Appearance" }));
    await user.click(screen.getByRole("button", { name: "Paragraphs" }));
    expect(screen.getByText("In").closest(".scripture")).toHaveAttribute(
      "data-layout",
      "paragraphs",
    );

    await user.click(screen.getByRole("button", { name: "Wide" }));
    expect(document.documentElement).toHaveAttribute("data-width", "wide");
    expect(localStorage.getItem("bible.appearance")).toContain('"layout":"paragraphs"');
  });

  it("explains how to build the module when it is missing", async () => {
    mockedInvoke.mockRejectedValue("The Bible module was not found at C:\\app\\kjv.sqlite.");
    render(<App />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The Bible module was not found");
    expect(alert).toHaveTextContent("pnpm modules");
  });
});
