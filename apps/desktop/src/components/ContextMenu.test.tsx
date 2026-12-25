import { invoke } from "@tauri-apps/api/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { useAppearance } from "../appearance";
import { notesInitialState, useNotes } from "../notes";
import { initialState, useReader } from "../store";
import { syncInitialState, useSync } from "../sync";
import type { Book, Chapter, ModuleInfo } from "../types";
import { useWorkspace, workspaceInitialState } from "../workspace/store";
import { ContextMenu, searchFor } from "./ContextMenu";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const info: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [1, 2, 3] },
];

const john1: Chapter = {
  book: "JHN",
  chapter: 1,
  verses: [
    { number: 1, nodes: [{ break: "paragraph" }, { text: "In the beginning was the Word." }] },
    {
      number: 2,
      nodes: [
        { text: "The same " },
        { text: "was", marks: ["added"] },
        { text: " in the beginning with God." },
      ],
    },
  ],
};

const mockedInvoke = vi.mocked(invoke);

function serve() {
  mockedInvoke.mockImplementation(async (command) => {
    switch (command) {
      case "list_modules":
        return [info];
      case "module_info":
        return info;
      case "list_books":
        return books;
      case "get_chapter":
        return john1;
      case "chapter_notes":
        return {
          notes: [],
          highlights: [],
          marks: { read: false, favourite: false, favourite_verses: [] },
        };
      case "list_notes":
      case "read_chapters":
      case "favourites":
        return [];
      case "sync_status":
        return { server: null, last: null, unsent: 0 };
      case "search":
        return { total: 0, books: [], verses: [] };
      default:
        return null;
    }
  });
}

async function openApp() {
  serve();
  const user = userEvent.setup();
  render(
    <>
      <App />
      <ContextMenu />
    </>,
  );
  await screen.findByText("In the beginning was the Word.");
  return { user, page: within(screen.getByRole("main")) };
}

describe("ContextMenu", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
    useAppearance
      .getState()
      .set({ theme: "system", look: "inset", layout: "verses", width: "medium" });
    localStorage.clear();
    localStorage.setItem("bible.location", '{"book":"JHN","chapter":1}');
    useWorkspace.setState(workspaceInitialState());
    useReader.setState({ ...initialState, page: { kind: "text" } });
    useNotes.setState(notesInitialState);
    useSync.setState(syncInitialState);
    window.getSelection()?.removeAllRanges();
  });

  it("offers the verse's own actions on a right-click, and copies it with its reference", async () => {
    const { user, page } = await openApp();

    await user.pointer({ keys: "[MouseRight]", target: page.getByText("The same") });
    const menu = within(screen.getByRole("menu", { name: "John 1:2" }));
    expect(menu.getByRole("menuitemradio", { name: "Highlight yellow" })).toBeInTheDocument();
    expect(menu.getByRole("menuitem", { name: "Write a note" })).toBeInTheDocument();
    // Nothing is selected, so there is nothing to search for or to copy as it is.
    expect(menu.queryByRole("menuitem", { name: /Search for/ })).not.toBeInTheDocument();
    expect(menu.queryByRole("menuitem", { name: "Copy" })).not.toBeInTheDocument();

    await user.click(menu.getByRole("menuitem", { name: "Copy John 1:2" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      "John 1:2\nThe same was in the beginning with God.",
    );
  });

  it("learns the verse by heart, as the selection bar does", async () => {
    const { user, page } = await openApp();
    await user.pointer({ keys: "[MouseRight]", target: page.getByText("The same") });
    await user.click(
      within(screen.getByRole("menu", { name: "John 1:2" })).getByRole("menuitem", {
        name: "Learn by heart",
      }),
    );
    const passage = { book: "JHN", chapter: 1, verse: 2, end_chapter: 1, end_verse: 2 };
    expect(mockedInvoke).toHaveBeenCalledWith("add_by_heart", {
      passage,
      today: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
    });

    // One already being learnt can be stopped from the same place.
    useNotes.setState((state) => ({
      progress: {
        ...state.progress,
        byHeart: [{ passage, added: 1, step: 0, due: "2026-12-26", gone_over: [], updated: 1 }],
      },
    }));
    await user.pointer({ keys: "[MouseRight]", target: page.getByText("The same") });
    const menu = within(screen.getByRole("menu", { name: "John 1:2" }));
    expect(menu.queryByRole("menuitem", { name: "Learn by heart" })).not.toBeInTheDocument();
    await user.click(menu.getByRole("menuitem", { name: "Stop learning by heart" }));
    expect(mockedInvoke).toHaveBeenCalledWith("remove_by_heart", { passage });
  });

  it("highlights the verses picked by their numbers", async () => {
    const { user, page } = await openApp();

    await user.click(page.getByRole("button", { name: "Select verse 1" }));
    await user.keyboard("{Shift>}");
    await user.click(page.getByRole("button", { name: "Select verse 2" }));
    await user.keyboard("{/Shift}");
    await user.pointer({ keys: "[MouseRight]", target: page.getByText("The same") });
    const menu = within(screen.getByRole("menu", { name: "John 1:1\u20132" }));
    await user.click(menu.getByRole("menuitemradio", { name: "Highlight green" }));

    expect(mockedInvoke).toHaveBeenCalledWith("set_highlight", {
      book: "JHN",
      chapter: 1,
      from: 1,
      to: 2,
      colour: "green",
    });
    expect(page.getByText("The same").closest(".verse")).toHaveAttribute("data-highlight", "green");
    expect(page.getByText("The same").closest(".verse")).not.toHaveAttribute("data-selected");
  });

  it("searches for the words selected", async () => {
    // jsdom lays nothing out, so a range has no box of its own; the selection bar asks for one.
    Range.prototype.getBoundingClientRect ??= () => new DOMRect();
    const { user, page } = await openApp();
    const text = page.getByText("In the beginning was the Word.", { selector: ".scripture *" })
      .firstChild as Text;
    const range = document.createRange();
    range.setStart(text, 7);
    range.setEnd(text, 16);
    window.getSelection()?.addRange(range);

    // The web view keeps a selection that is right-clicked; user-event's pointer would not.
    fireEvent.contextMenu(page.getByText(/In the beginning/, { selector: ".scripture *" }));
    const menu = within(screen.getByRole("menu", { name: "John 1:1" }));
    expect(menu.getByRole("menuitem", { name: "Copy" })).toBeInTheDocument();
    await user.click(menu.getByRole("menuitem", { name: "Search for \u201cbeginning\u201d" }));

    expect(screen.getByRole("searchbox", { name: "Search the Bible" })).toHaveValue("beginning");
  });

  it("moves with the arrow keys and closes on Escape, keeping the verses picked", async () => {
    const { user, page } = await openApp();
    await user.click(page.getByRole("button", { name: "Select verse 2" }));

    await user.keyboard("{Shift>}{F10}{/Shift}");
    const menu = within(screen.getByRole("menu", { name: "John 1:2" }));
    expect(menu.getByRole("menuitem", { name: "Copy John 1:2" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(menu.getByRole("menuitem", { name: "Make a picture" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(menu.getByRole("menuitemradio", { name: "Highlight yellow" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(menu.getByRole("menuitemradio", { name: "Highlight green" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(menu.getByRole("menuitem", { name: "Write a note" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(page.getByText("The same").closest(".verse")).toHaveAttribute("data-selected");
  });

  it("offers a way to another passage elsewhere, and leaves fields their own menu", async () => {
    const { user } = await openApp();

    await user.pointer({
      keys: "[MouseRight]",
      target: screen.getByRole("navigation", { name: "Books" }),
    });
    await user.click(screen.getByRole("menuitem", { name: "Go to a passage\u2026" }));
    const field = screen.getByRole("combobox", { name: "Place or words" });

    // Not prevented: the web view shows its own cut, copy and paste.
    expect(fireEvent.contextMenu(field)).toBe(true);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("searchFor", () => {
  it("searches a word alone, several as a phrase, and leaves verse numbers out", () => {
    expect(searchFor("beginning,")).toBe("beginning");
    expect(searchFor("16 For God so loved")).toBe('"For God so loved"');
    expect(searchFor("3 16")).toBeNull();
  });
});
