import { afterEach, expect, it, vi } from "vitest";
import { remember } from "./remember";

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
  expect(await opened(false)).toBe(true);
  remember("notes-panel", false);
  expect(await opened(false)).toBe(false);
  remember("notes-panel", true);
  expect(await opened(true)).toBe(false);
});
