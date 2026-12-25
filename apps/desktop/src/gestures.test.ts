import { describe, expect, it } from "vitest";
import { chapterTurn, direction, FLICK, HOLD, sheetCloses, speedOf, textOffset } from "./gestures";

describe("direction", () => {
  it("waits for the first few pixels", () => {
    expect(direction(3, 4, 40)).toBe("undecided");
    expect(direction(0, 0, 0)).toBe("undecided");
  });

  it("tells sideways from up and down", () => {
    expect(direction(14, 3, 60)).toBe("sideways");
    expect(direction(-14, 3, 60)).toBe("sideways");
    expect(direction(3, 14, 60)).toBe("vertical");
    expect(direction(-2, -14, 60)).toBe("vertical");
  });

  it("leaves a diagonal to the scrolling", () => {
    expect(direction(10, 10, 60)).toBe("vertical");
    expect(direction(11, 10, 60)).toBe("vertical");
  });

  it("takes a press that sat still as a long-press to select, even once it moves", () => {
    expect(direction(1, 1, HOLD)).toBe("hold");
    expect(direction(40, 0, HOLD + 200)).toBe("hold");
  });
});

describe("textOffset", () => {
  it("follows the finger at first, then gives less and less", () => {
    expect(textOffset(0, true)).toBe(0);
    const small = textOffset(-20, true);
    expect(small).toBeLessThan(0);
    expect(small).toBeGreaterThan(-20);
    expect(textOffset(400, true)).toBeLessThan(96);
    expect(textOffset(400, true)).toBeGreaterThan(textOffset(200, true));
  });

  it("barely moves with no chapter that way", () => {
    expect(Math.abs(textOffset(300, false))).toBeLessThan(Math.abs(textOffset(300, true)) / 2);
  });
});

describe("chapterTurn", () => {
  it("turns forwards to the left and back to the right, once far enough", () => {
    expect(chapterTurn(-150, 0, 390)).toBe("next");
    expect(chapterTurn(150, 0, 390)).toBe("previous");
    expect(chapterTurn(-60, 0, 390)).toBeNull();
  });

  it("turns on a quick flick the same way, not on a twitch", () => {
    expect(chapterTurn(-50, -FLICK, 390)).toBe("next");
    expect(chapterTurn(-50, FLICK, 390)).toBeNull();
    expect(chapterTurn(-12, -2, 390)).toBeNull();
  });
});

describe("speedOf", () => {
  it("measures over the last 100 ms", () => {
    expect(speedOf([])).toBe(0);
    expect(speedOf([{ t: 0, x: 10 }])).toBe(0);
    expect(
      speedOf([
        { t: 0, x: 0 },
        { t: 200, x: 0 },
        { t: 250, x: 25 },
        { t: 300, x: 50 },
      ]),
    ).toBe(0.5);
  });
});

describe("sheetCloses", () => {
  it("closes a sheet pulled a third of the way down, or flicked", () => {
    expect(sheetCloses(160, 0, 480)).toBe(true);
    expect(sheetCloses(159, 0, 480)).toBe(false);
    expect(sheetCloses(40, FLICK, 480)).toBe(true);
  });

  it("leaves it open after a twitch, or a flick back up", () => {
    expect(sheetCloses(12, 2, 480)).toBe(false);
    expect(sheetCloses(100, -FLICK, 480)).toBe(false);
  });
});
