import { afterEach, expect, it, vi } from "vitest";
import { useNotes } from "./notes";
import { remember } from "./remember";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (command: string) =>
    command === "chapter_notes"
      ? { notes: [], highlights: [], marks: { read: true, favourite: false, favourite_verses: [] } }
      : null,
  ),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it("starts as it was left on a computer, and never over the text on a phone", async () => {
  const opened = async (phone: boolean) => {
    vi.resetModules();
    vi.spyOn(window, "matchMedia").mockImplementation(
      () => ({ matches: phone, addEventListener() {}, removeEventListener() {} }) as never,
    );
    return (await import("./notes")).useNotes.getState().panelOpen;
  };
  // A reader from before, who has a place in the text and never shut the notes. (This file's own
  // first opening, when it was loaded, has left them shut.)
  localStorage.clear();
  remember("location", { book: "JHN", chapter: 1 });
  expect(await opened(false)).toBe(true);
  remember("notes-panel", false);
  expect(await opened(false)).toBe(false);
  remember("notes-panel", true);
  expect(await opened(true)).toBe(false);
});

it("starts shut on a first opening, and stays so until the reader opens it", async () => {
  const opened = async () => {
    vi.resetModules();
    return (await import("./notes")).useNotes.getState();
  };
  expect((await opened()).panelOpen).toBe(false);
  // The next opening has a place in the text, and is no first one.
  remember("location", { book: "JHN", chapter: 1 });
  expect((await opened()).panelOpen).toBe(false);
  (await opened()).setPanelOpen(true);
  expect((await opened()).panelOpen).toBe(true);
});

it("stays with the chapter turned to while the one before is being marked", async () => {
  const { loadChapter, setRead } = useNotes.getState();
  await loadChapter({ book: "JHN", chapter: 1 });
  await Promise.all([
    setRead({ book: "JHN", chapter: 1 }, true),
    loadChapter({ book: "JHN", chapter: 2 }),
  ]);
  expect(useNotes.getState().chapter?.place).toBe("JHN 2");
});
