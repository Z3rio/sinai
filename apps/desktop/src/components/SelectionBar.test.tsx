import { expect, it } from "vitest";
import { behindBar } from "./SelectionBar";

it("scrolls picked verses out from behind the bar, and no further", () => {
  expect(behindBar({ top: 300, bottom: 400 }, 700)).toBe(0);
  expect(behindBar({ top: 650, bottom: 760 }, 700)).toBe(70);
  // Longer than the screen: its start stays below the top bar.
  expect(behindBar({ top: 200, bottom: 1500 }, 700)).toBe(96);
  expect(behindBar({ top: 40, bottom: 1500 }, 700)).toBe(0);
});
