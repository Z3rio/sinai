import { describe, expect, it } from "vitest";
import { useDock } from "./Dock";

describe("the dock while reading", () => {
  it("folds reading on down, and comes out going back up, at the top and at the end", () => {
    const at = (top: number) => {
      useDock.getState().scrolled(top, 3000, 800);
      return useDock.getState();
    };
    expect(at(0).folded).toBe(false);
    expect(at(200).folded).toBe(true);
    // A small step back is not yet going up.
    expect(at(190).folded).toBe(true);
    expect(at(150).folded).toBe(false);
    expect(at(600).folded).toBe(true);
    expect(at(1100).progress).toBe(0.5);
    // Near the end, where the way on is, it comes out.
    expect(at(2100).folded).toBe(false);
    expect(at(40).folded).toBe(false);
  });
});
