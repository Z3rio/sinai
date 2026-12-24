import { invoke } from "@tauri-apps/api/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { useAppearance } from "./appearance";
import {
  changePage,
  give,
  glide,
  keyScroll,
  LINE_STEP,
  leave,
  PAGE_OVERLAP,
  strokeTimes,
  topWithin,
} from "./motion";
import { notesInitialState, useNotes } from "./notes";
import { initialState, useReader } from "./store";
import { syncInitialState, useSync } from "./sync";
import type { Book, Chapter, ModuleInfo } from "./types";
import { useWorkspace, workspaceInitialState } from "./workspace/store";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const info: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};

const books: Book[] = [{ code: "JHN", name: "John", group: "new_testament", chapters: [1, 2, 3] }];

const verses = (words: string) =>
  Array.from({ length: 12 }, (_, i) => ({ number: i + 1, nodes: [{ text: `${words} ${i + 1}` }] }));

const chapters: Record<string, Chapter> = {
  "JHN 1": { book: "JHN", chapter: 1, verses: verses("The Word") },
  "JHN 2": { book: "JHN", chapter: 2, verses: verses("A marriage") },
};

const mockedInvoke = vi.mocked(invoke);

function serve() {
  mockedInvoke.mockImplementation(async (command, args) => {
    switch (command) {
      case "list_modules":
        return [info];
      case "module_info":
        return info;
      case "list_books":
        return books;
      case "get_chapter": {
        const { book, chapter } = args as { book: string; chapter: number };
        return chapters[`${book} ${chapter}`];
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
      case "sync_status":
        return { server: null, last: null, unsent: 0 };
      default:
        return null;
    }
  });
}

/** Pretends the reader's system does, or does not, ask for less motion. */
function motion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query === "(prefers-reduced-motion: reduce)",
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

/** A stand-in for the web view's view transitions, which jsdom does not have. */
function viewTransitions() {
  const start = vi.fn((update: () => void) => {
    update();
    return { updateCallbackDone: Promise.resolve(), ready: Promise.resolve() };
  });
  Object.defineProperty(document, "startViewTransition", { configurable: true, value: start });
  return start;
}

const scrollTo = vi.fn();

beforeEach(() => {
  mockedInvoke.mockReset();
  useAppearance
    .getState()
    .set({ theme: "system", look: "inset", layout: "verses", width: "medium" });
  localStorage.clear();
  useWorkspace.setState(workspaceInitialState());
  useReader.setState({ ...initialState, page: { kind: "text" } });
  useNotes.setState(notesInitialState);
  useSync.setState(syncInitialState);
  scrollTo.mockReset();
  Element.prototype.scrollTo = scrollTo as unknown as Element["scrollTo"];
  motion(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "scrollTo");
  Reflect.deleteProperty(document, "startViewTransition");
});

describe("keyScroll", () => {
  const box = { top: 1000, height: 800, max: 5000, covered: 44 };

  it("moves a line with the arrows and a screen with the page keys and Space", () => {
    expect(keyScroll("ArrowDown", false, box)).toBe(1000 + LINE_STEP);
    expect(keyScroll("ArrowUp", false, box)).toBe(1000 - LINE_STEP);
    // A screen less the bar over the text and a little overlap, so the eye keeps its place.
    const page = 800 - 44 - PAGE_OVERLAP;
    expect(keyScroll("PageDown", false, box)).toBe(1000 + page);
    expect(keyScroll("PageUp", false, box)).toBe(1000 - page);
    expect(keyScroll(" ", false, box)).toBe(1000 + page);
    expect(keyScroll(" ", true, box)).toBe(1000 - page);
  });

  it("goes to the ends with Home and End, and stops at them", () => {
    expect(keyScroll("Home", false, box)).toBe(0);
    expect(keyScroll("End", false, box)).toBe(5000);
    expect(keyScroll("ArrowUp", false, { ...box, top: 10 })).toBe(0);
    expect(keyScroll("PageDown", false, { ...box, top: 4900 })).toBe(5000);
  });

  it("leaves other keys alone", () => {
    expect(keyScroll("a", false, box)).toBeNull();
    expect(keyScroll("Enter", false, box)).toBeNull();
  });
});

describe("glide", () => {
  it("scrolls smoothly, or at once when the reader wants less motion", () => {
    const box = document.createElement("div");
    glide(box, 300);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: "smooth" });

    motion(true);
    glide(box, 600);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 600, behavior: "auto" });
  });
});

describe("topWithin", () => {
  it("measures where a verse will rest, leaving out the entrance still moving it", () => {
    const box = document.createElement("div");
    const moving = document.createElement("div");
    const verse = document.createElement("p");
    moving.append(verse);
    box.append(moving);
    document.body.append(box);
    moving.style.transform = "matrix(1, 0, 0, 1, 0, 10)";
    box.getBoundingClientRect = () => new DOMRect(0, 50, 100, 500);
    verse.getBoundingClientRect = () => new DOMRect(0, 450, 100, 20);
    box.scrollTop = 0;
    expect(topWithin(verse, box)).toBe(390);
    box.remove();
  });
});

describe("changePage", () => {
  it("changes at once where there are no view transitions", () => {
    const update = vi.fn();
    expect(changePage(update)).toBeUndefined();
    expect(update).toHaveBeenCalledOnce();
  });

  it("fades from one page to the next where there are", async () => {
    const start = viewTransitions();
    const update = vi.fn();
    await changePage(update);
    expect(start).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });

  it("does not fade when the reader wants less motion", () => {
    motion(true);
    const start = viewTransitions();
    const update = vi.fn();
    changePage(update);
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });
});

describe("moving through the text", () => {
  async function openJohn1() {
    serve();
    render(<App />);
    await screen.findByText("The Word 12");
    return screen.getByRole("main").querySelector<HTMLElement>(".scroller") as HTMLElement;
  }

  it("glides to a verse in the chapter being read, and marks it", async () => {
    await openJohn1();
    scrollTo.mockClear();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 1, verse: 9 }));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
    expect(screen.getByText("The Word 9").closest(".verse")).toHaveAttribute("data-focus");
  });

  it("marks the same verse afresh when it is jumped to again", async () => {
    await openJohn1();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 1, verse: 9 }));
    const verse = screen.getByText("The Word 9").closest(".verse");
    const first = verse?.getAttribute("data-focus");
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 1, verse: 9 }));
    // The same element, not the chapter drawn again, under the other name of the mark.
    expect(screen.getByText("The Word 9").closest(".verse")).toBe(verse);
    expect(verse?.getAttribute("data-focus")).not.toBe(first);
  });

  it("lands at once on a verse in another chapter, never scrolling there from the top", async () => {
    await openJohn1();
    scrollTo.mockClear();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 2, verse: 9 }));
    await screen.findByText("A marriage 9");
    // Placed directly, before the chapter is drawn: no scrolling at all.
    expect(scrollTo).not.toHaveBeenCalled();
    expect(screen.getByText("A marriage 9").closest(".verse")).toHaveAttribute("data-focus");
  });

  it("does not glide when the reader wants less motion", async () => {
    motion(true);
    await openJohn1();
    scrollTo.mockClear();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 1, verse: 9 }));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: "auto" }));
    expect(scrollTo).not.toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
  });

  it("fades to another chapter, but not to a verse in the same one", async () => {
    await openJohn1();
    const start = viewTransitions();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 1, verse: 3 }));
    expect(start).not.toHaveBeenCalled();
    await act(() => useReader.getState().goTo({ book: "JHN", chapter: 2 }));
    expect(start).toHaveBeenCalledOnce();
    await screen.findByText("A marriage 1");
    act(() => useReader.getState().showHome());
    expect(start).toHaveBeenCalledTimes(2);
  });

  it("scrolls the text with the keys, wherever the focus is on the page", async () => {
    const scroller = await openJohn1();
    Object.defineProperty(scroller, "clientHeight", { configurable: true, value: 800 });
    Object.defineProperty(scroller, "scrollHeight", { configurable: true, value: 4000 });
    scrollTo.mockClear();

    fireEvent.keyDown(document.body, { key: "PageDown" });
    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 800 - PAGE_OVERLAP,
      behavior: "smooth",
    });

    fireEvent.keyDown(document.body, { key: "End" });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 3200, behavior: "smooth" });
  });

  it("leaves the keys to fields, to buttons Space presses, and to the book list", async () => {
    await openJohn1();
    scrollTo.mockClear();

    fireEvent.keyDown(screen.getByRole("button", { name: "Next chapter: John 2" }), { key: " " });
    fireEvent.keyDown(screen.getByRole("button", { name: "John 1" }), { key: "PageDown" });
    fireEvent.keyDown(document.body, { key: "ArrowDown", altKey: true });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe("give", () => {
  it("gives a button about three in a hundred, an icon more and a wide row less", () => {
    expect(give(120, 32)).toBeCloseTo(0.967);
    expect(give(28, 28)).toBe(0.94);
    expect(give(600, 40)).toBeCloseTo(0.993);
  });
});

describe("strokeTimes", () => {
  it("runs one stroke through the pieces at an even speed", () => {
    expect(strokeTimes([10, 30, 60], 200)).toEqual([
      { delay: 0, time: 20 },
      { delay: 20, time: 60 },
      { delay: 80, time: 120 },
    ]);
    expect(strokeTimes([], 200)).toEqual([]);
  });
});

describe("leave", () => {
  const leaving = (name: string) => {
    let done: () => void = () => {};
    const finished = new Promise<void>((resolve) => {
      done = resolve;
    });
    return { animationName: name, finished, finish: vi.fn(), done };
  };

  it("keeps what was taken away as a picture until it has left", async () => {
    const parent = document.createElement("div");
    const node = document.createElement("div");
    node.id = "menu";
    node.setAttribute("role", "menu");
    const out = leaving("pop-out");
    const arriving = leaving("pop");
    node.getAnimations = () => [out, arriving] as unknown as Animation[];
    document.body.append(parent);

    leave(node, parent, null);
    expect(node.parentNode).toBe(parent);
    expect(node.inert).toBe(true);
    expect(node.getAttribute("aria-hidden")).toBe("true");
    // Out of reach: nothing finds it by name or by role while it goes.
    expect(node.id).toBe("");
    expect(node.hasAttribute("role")).toBe(false);
    expect(arriving.finish).toHaveBeenCalled();

    out.done();
    await out.finished;
    await Promise.resolve();
    expect(node.isConnected).toBe(false);
    parent.remove();
  });

  it("does not put back what has no leaving of its own", () => {
    const parent = document.createElement("div");
    const node = document.createElement("div");
    node.getAnimations = () => [];
    leave(node, parent, null);
    expect(node.parentNode).toBeNull();
  });
});
