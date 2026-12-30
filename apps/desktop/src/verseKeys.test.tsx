import { invoke } from "@tauri-apps/api/core";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { type TextLayout, useAppearance } from "./appearance";
import { ContextMenu } from "./components/ContextMenu";
import { usePicture } from "./components/VersePicture";
import { bringIntoSight } from "./motion";
import { notesInitialState, useNotes } from "./notes";
import { initialState, useReader } from "./store";
import type { Book, Chapter, ModuleInfo, NamedWord } from "./types";
import { useWorkspace, workspaceInitialState } from "./workspace/store";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
// jsdom draws nothing and has no fonts to load: only the window of a picture is looked at here.
vi.mock("./versePicture", async (original) => ({
  ...(await original<typeof import("./versePicture")>()),
  readyPicture: () => new Promise(() => {}),
}));
const mockedInvoke = vi.mocked(invoke);

const info: ModuleInfo = {
  id: "bsb",
  name: "Berean Standard Bible",
  abbreviation: "BSB",
  language: "en",
  license: "Public Domain",
  source: null,
};

const books: Book[] = [
  { code: "JHN", name: "John", group: "new_testament", chapters: [3, 5] },
  { code: "ACT", name: "Acts", group: "new_testament", chapters: [1] },
];

/** Starts late and leaves verse 4 out, as some chapters do. */
const john5: Chapter = {
  book: "JHN",
  chapter: 5,
  verses: [
    { number: 2, nodes: [{ break: "paragraph" }, { text: "Now there is in Jerusalem a pool." }] },
    { number: 3, nodes: [{ text: "Here lay the sick." }, { note: "Some add verse 4." }] },
    { number: 5, nodes: [{ text: "One man was there." }] },
    { number: 6, nodes: [{ text: "Simon and Peter saw Andrew in Jerusalem." }] },
  ],
};

const john3: Chapter = {
  book: "JHN",
  chapter: 3,
  verses: [{ number: 1, nodes: [{ break: "paragraph" }, { text: "There was a man." }] }],
};

const names: NamedWord[] = [
  { verse: 2, word: "Jerusalem", id: "Jerusalem@Jos", name: "Jerusalem", kind: "place" },
  { verse: 6, word: "Simon", id: "Peter@Mat", name: "Peter", kind: "person" },
  { verse: 6, word: "Peter", id: "Peter@Mat", name: "Peter", kind: "person" },
  { verse: 6, word: "Andrew", id: "Andrew@Mat", name: "Andrew", kind: "person" },
  { verse: 6, word: "Jerusalem", id: "Jerusalem@Jos", name: "Jerusalem", kind: "place" },
];

function serve() {
  mockedInvoke.mockImplementation(async (command, args) => {
    const given = (args ?? {}) as Record<string, unknown>;
    switch (command) {
      case "list_modules":
        return [info];
      case "module_info":
        return info;
      case "list_books":
        return books;
      case "get_chapter":
        return given.chapter === 3 ? john3 : john5;
      case "names_in_text":
        return given.chapter === 5 ? names : [];
      case "person_or_place": {
        const found = names.find(({ id }) => id === given.id);
        return {
          ...found,
          summary: null,
          meaning: null,
          description: null,
          point: null,
          relatives: given.id === "Peter@Mat" ? [{ relation: "sibling", ...names[3] }] : [],
          verses: 1,
          samples: [{ book: "JHN", chapter: 3, verse: 1 }],
        };
      }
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
      default:
        return null;
    }
  });
}

const verse = (number: number) => screen.getByRole("button", { name: `Select verse ${number}` });
const bar = (name: string) => screen.getByRole("toolbar", { name });
const button = (name: string) => screen.getByRole("button", { name });

async function open(layout: TextLayout = "verses") {
  useAppearance.getState().set({ layout });
  const user = userEvent.setup();
  render(
    <>
      <App />
      <ContextMenu />
    </>,
  );
  await waitFor(() => expect(document.querySelectorAll("[data-name]")).toHaveLength(5));
  return user;
}

/** Goes into the text with Tab, from what comes before it. */
async function tabIn(user: ReturnType<typeof userEvent.setup>) {
  act(() => button("Add John 5 to favourites").focus());
  await user.tab();
}

beforeEach(() => {
  mockedInvoke.mockReset();
  serve();
  localStorage.clear();
  localStorage.setItem("bible.location", '{"book":"JHN","chapter":5}');
  useWorkspace.setState(workspaceInitialState());
  useReader.setState({ ...initialState, page: { kind: "text" } });
  useNotes.setState(notesInitialState);
  usePicture.setState({ pictured: null });
  window.getSelection()?.removeAllRanges();
});

describe.each(["verses", "paragraphs"] as const)("the text by keyboard, in %s", (layout) => {
  it("is one stop, with the arrows going from verse to verse over what is missing", async () => {
    const user = await open(layout);
    await tabIn(user);
    expect(verse(2)).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(verse(5)).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(verse(3)).toHaveFocus();

    // Left and Right come by the footnotes too.
    await user.keyboard("{ArrowRight}");
    expect(button("Note: Some add verse 4.")).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Some add verse 4.");
    await user.keyboard("{ArrowRight}");
    expect(verse(5)).toHaveFocus();

    // Out of the text in one step, and back where the reader was.
    await user.tab();
    expect(document.querySelector(".scripture")).not.toContainElement(
      document.activeElement as HTMLElement,
    );
    await user.tab({ shift: true });
    expect(verse(5)).toHaveFocus();
  });

  it("picks a verse, does something with it, and has the focus again", async () => {
    const user = await open(layout);
    await tabIn(user);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(verse(3)).toHaveAttribute("aria-pressed", "true");
    expect(within(bar("Verse 3")).getByRole("button", { name: "Highlight yellow" })).toHaveFocus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(mockedInvoke).toHaveBeenCalledWith("set_highlight", {
      book: "JHN",
      chapter: 5,
      from: 3,
      to: 3,
      colour: "green",
    });
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    expect(verse(3)).toHaveFocus();
    expect(verse(3)).toHaveAttribute("aria-pressed", "false");

    // Space does as Enter, and Escape lets go.
    await user.keyboard(" ");
    expect(bar("Verse 3")).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    expect(verse(3)).toHaveFocus();
  });

  it("picks a run with Shift, and draws it back", async () => {
    const user = await open(layout);
    await tabIn(user);
    await user.keyboard("{ArrowDown}{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    expect(bar("Verses 3–6")).toBeInTheDocument();
    expect(verse(6)).toHaveFocus();
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(bar("Verses 3–5")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(bar("Verses 3–5")).toContainElement(document.activeElement as HTMLElement);

    // Tab goes back to the text with the verses still picked, so it is no trap.
    await user.tab();
    expect(verse(5)).toHaveFocus();
    expect(bar("Verses 3–5")).toBeInTheDocument();
    await user.keyboard("{Enter}{End}{ArrowLeft}{Home}{ArrowLeft}");
    expect(button("Make a picture")).toHaveFocus();
  });

  it("opens the card of a name from the bar, and comes back to the verse", async () => {
    const user = await open(layout);
    await tabIn(user);
    await user.keyboard("{Enter}{End}");
    expect(button("About Jerusalem")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Person or place" })).toHaveFocus();
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(verse(2)).toHaveFocus();
  });

  it("lists the names of a verse in its menu, each once", async () => {
    const user = await open(layout);
    await tabIn(user);
    await user.keyboard("{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}{Shift>}{F10}{/Shift}");
    const menu = within(screen.getByRole("menu", { name: "John 5:6" }));
    expect(menu.getByRole("menuitem", { name: "People and places" })).toBeInTheDocument();
    await user.keyboard("{End}{Enter}");
    const listed = within(screen.getByRole("menu", { name: "People and places" }));
    expect(listed.getAllByRole("menuitem").map((row) => row.textContent)).toEqual([
      "Peter",
      "Andrew",
      "Jerusalem",
    ]);
    await user.keyboard("{Enter}");
    const card = within(screen.getByRole("dialog", { name: "Person or place" }));
    expect(await card.findByRole("heading", { name: "Peter" })).toBeInTheDocument();

    // A relative opened in the card leaves the focus in it, and Tab stays there.
    await user.click(card.getByRole("button", { name: "Andrew" }));
    expect(await card.findByRole("heading", { name: "Andrew" })).toBeInTheDocument();
    for (let stop = 0; stop < 5; stop++) {
      await user.tab();
      expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    }
    await user.click(card.getByRole("button", { name: "Close" }));
    expect(verse(6)).toHaveFocus();
  });
});

describe("the focus of the text", () => {
  it("goes to the bar and back where React draws everything twice, as in development", async () => {
    const user = userEvent.setup();
    render(<App />, { wrapper: StrictMode });
    await waitFor(() => expect(document.querySelectorAll("[data-name]")).toHaveLength(5));
    await tabIn(user);
    await user.keyboard("{Enter}");
    expect(button("Highlight yellow")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(verse(2)).toHaveFocus();
  });

  it("goes to the note written on a verse, and back when it is done", async () => {
    const user = await open();
    await tabIn(user);
    await user.keyboard("{Enter}");
    act(() => button("Note").focus());
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("textbox", { name: "Note" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(verse(2)).toHaveFocus());
  });

  it("goes to the picture, and back", async () => {
    const user = await open();
    await tabIn(user);
    await user.keyboard("{Enter}");
    act(() => button("Make a picture").focus());
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Picture" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(verse(2)).toHaveFocus();
  });

  it("stays where the reader is when the text is laid out anew after a jump", async () => {
    const user = await open();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 5, verse: 3 }));
    await tabIn(user);
    expect(verse(3)).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    act(() => useAppearance.getState().set({ headings: "hidden" }));
    act(() => useAppearance.getState().set({ headings: "shown" }));
    await tabIn(user);
    expect(verse(6)).toHaveFocus();
  });

  it("follows to another chapter", async () => {
    const user = await open();
    await tabIn(user);
    await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");
    await waitFor(() => expect(verse(1)).toHaveFocus());
  });

  it("comes back from the menu over the picked verses to the bar", async () => {
    const user = await open();
    await tabIn(user);
    await user.keyboard("{Enter}{Shift>}{F10}{/Shift}");
    expect(screen.getByRole("menu", { name: "John 5:2" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(button("Highlight yellow")).toHaveFocus();
    expect(bar("Verse 2")).toBeInTheDocument();
  });

  it("is left alone by the pointer, whose press still takes a verse away again", async () => {
    const user = await open();
    await user.click(verse(3));
    expect(bar("Verse 3")).not.toContainElement(document.activeElement as HTMLElement);
    await user.click(verse(3));
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
  });
});

describe("bringIntoSight", () => {
  /** A text 2000px long in a window of 600, scrolled to `top`. */
  const box = (top: number) => {
    const element = document.createElement("div");
    Object.defineProperties(element, {
      clientHeight: { value: 600 },
      scrollHeight: { value: 2000 },
    });
    element.scrollTop = top;
    element.scrollTo = vi.fn();
    return element;
  };
  const wentTo = (element: HTMLElement) =>
    vi.mocked(element.scrollTo).mock.calls.map(([to]) => (to as ScrollToOptions).top);

  it("moves only as far as it takes, and keeps the start of a long verse", () => {
    const still = box(400);
    bringIntoSight(still, { top: 100, bottom: 200 }, 52);
    expect(wentTo(still)).toEqual([]);

    const below = box(400);
    bringIntoSight(below, { top: 500, bottom: 560 }, 52);
    expect(wentTo(below)).toEqual([448]);

    const above = box(400);
    bringIntoSight(above, { top: 10, bottom: 60 }, 52);
    expect(wentTo(above)).toEqual([334]);

    const long = box(400);
    bringIntoSight(long, { top: 300, bottom: 1500 }, 52);
    expect(wentTo(long)).toEqual([624]);
  });
});
