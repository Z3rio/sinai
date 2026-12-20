import { describe, expect, it } from "vitest";
import {
  chapterTurn,
  direction,
  EDGE,
  endsOpen,
  FLICK,
  HOLD,
  openness,
  type Start,
  speedOf,
  swipeFor,
  textOffset,
} from "./gestures";

const nothingOpen: Start = { x: 200, width: 390, books: false, notes: false, text: true };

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

describe("swipeFor", () => {
  it("pulls the book list out from the left edge, rightwards only", () => {
    expect(swipeFor({ ...nothingOpen, x: 4 }, 20)).toBe("open-books");
    expect(swipeFor({ ...nothingOpen, x: EDGE }, 20)).toBe("open-books");
    expect(swipeFor({ ...nothingOpen, x: 4, text: false }, -20)).toBeNull();
  });

  it("pulls the notes out from the right edge, leftwards only", () => {
    expect(swipeFor({ ...nothingOpen, x: 386 }, -20)).toBe("open-notes");
    expect(swipeFor({ ...nothingOpen, x: 386, text: false }, 20)).toBeNull();
  });

  it("closes an open drawer the way it came, from anywhere", () => {
    expect(swipeFor({ ...nothingOpen, books: true }, -20)).toBe("close-books");
    expect(swipeFor({ ...nothingOpen, books: true }, 20)).toBeNull();
    expect(swipeFor({ ...nothingOpen, notes: true }, 20)).toBe("close-notes");
    expect(swipeFor({ ...nothingOpen, notes: true }, -20)).toBeNull();
    // An open drawer is in front of the text: no chapter turns behind it.
    expect(swipeFor({ ...nothingOpen, books: true, x: 4 }, 20)).toBeNull();
  });

  it("turns the chapter across the text, and only on the text", () => {
    expect(swipeFor(nothingOpen, -20)).toBe("chapter");
    expect(swipeFor(nothingOpen, 20)).toBe("chapter");
    expect(swipeFor({ ...nothingOpen, text: false }, -20)).toBeNull();
  });
});

describe("openness", () => {
  it("follows the finger out and back", () => {
    expect(openness("open-books", 0, 300)).toBe(0);
    expect(openness("open-books", 150, 300)).toBe(0.5);
    expect(openness("close-books", -75, 300)).toBe(0.75);
    expect(openness("open-notes", -100, 400)).toBe(0.25);
    expect(openness("close-notes", 300, 400)).toBe(0.25);
  });

  it("stays between closed and open", () => {
    expect(openness("open-books", 900, 300)).toBe(1);
    expect(openness("open-books", -40, 300)).toBe(0);
    expect(openness("close-notes", -50, 400)).toBe(1);
  });
});

describe("endsOpen", () => {
  it("goes to the nearer end on a slow release", () => {
    expect(endsOpen(0.6, 0)).toBe(true);
    expect(endsOpen(0.4, 0.1)).toBe(false);
  });

  it("goes the way a flick was going, however far it got", () => {
    expect(endsOpen(0.15, FLICK)).toBe(true);
    expect(endsOpen(0.9, -FLICK * 2)).toBe(false);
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
