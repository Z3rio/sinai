import { describe, expect, it } from "vitest";
import { measureOf, nameOf, readWidth, snapWidth, stepWidth, widthOf } from "./width";

// A rem of 16px; a pane with room for 80rem of text.
const ROOM = 80 * 16;

describe("text width by dragging", () => {
  it("snaps to the four widths when close to one", () => {
    expect(snapWidth(52.8 * 16, ROOM)).toBe(52);
    expect(snapWidth(43 * 16, ROOM)).toBe(44);
    expect(snapWidth(67 * 16, ROOM)).toBe(68);
  });

  it("stops anywhere between them", () => {
    expect(snapWidth(58.33 * 16, ROOM)).toBe(58.3);
  });

  it("is full at the edge of the room, and never narrower than narrow", () => {
    expect(snapWidth(79 * 16, ROOM)).toBe("full");
    expect(snapWidth(20 * 16, ROOM)).toBe(44);
  });

  it("counts in rem, whatever the size of the type", () => {
    expect(snapWidth(52 * 20, 100 * 20, 20)).toBe(52);
  });

  it("steps through the widths with the arrow keys", () => {
    expect(stepWidth(52, 1, ROOM)).toBe(68);
    expect(stepWidth(68, 1, ROOM)).toBe("full");
    expect(stepWidth("full", -1, ROOM)).toBe(68);
    expect(stepWidth(58, -1, ROOM)).toBe(52);
    expect(stepWidth(44, -1, ROOM)).toBe(44);
    // In a narrow pane, wide does not fit: one step from medium is full.
    expect(stepWidth(52, 1, 60 * 16)).toBe("full");
  });

  it("names the four widths and measures any width", () => {
    expect(widthOf("medium")).toBe(52);
    expect(nameOf(68)).toBe("wide");
    expect(nameOf(58.3)).toBeNull();
    expect(measureOf(58.3)).toBe("58.3rem");
    expect(measureOf("full")).toBe("none");
  });

  it("reads back only widths it could have written", () => {
    expect(readWidth(60)).toBe(60);
    expect(readWidth("full")).toBe("full");
    expect(readWidth(10)).toBeNull();
    expect(readWidth("wide")).toBeNull();
  });
});
