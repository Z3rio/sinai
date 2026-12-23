import { afterEach, describe, expect, it, vi } from "vitest";
import { anchorAt, keepPlace, lineOf, type Span } from "./scrolling";

// One translation's verses, and another's that runs longer and lacks verse 3.
const kjv: Span[] = [
  { verse: 1, top: 0, bottom: 40 },
  { verse: 2, top: 40, bottom: 120 },
  { verse: 3, top: 120, bottom: 160 },
  { verse: 4, top: 160, bottom: 200 },
];
const other: Span[] = [
  { verse: 1, top: 0, bottom: 60 },
  { verse: 2, top: 60, bottom: 200 },
  { verse: 4, top: 200, bottom: 260 },
];

describe("linked scrolling", () => {
  it("finds the verse and how far into it a line falls", () => {
    expect(anchorAt(kjv, 80)).toEqual({ verse: 2, fraction: 0.5 });
    expect(anchorAt(kjv, 0)).toEqual({ verse: 1, fraction: 0 });
    expect(anchorAt(kjv, 999)).toEqual({ verse: 4, fraction: 1 });
    expect(anchorAt([], 10)).toBeNull();
  });

  it("brings the same point of the same verse to the top in another translation", () => {
    expect(lineOf(other, { verse: 2, fraction: 0.5 })).toBe(130);
    expect(lineOf(other, anchorAt(kjv, 160) ?? { verse: 0, fraction: 0 })).toBe(200);
  });

  it("stops at the foot of the verse before one the other translation lacks", () => {
    expect(lineOf(other, { verse: 3, fraction: 0.2 })).toBe(200);
    expect(lineOf(other, { verse: 0, fraction: 0 })).toBeNull();
  });
});

describe("keepPlace", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  /** Ten verses, each `tall` px high, in a box that scrolls. */
  function text() {
    let resized = () => {};
    vi.useFakeTimers();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const size = { tall: 40, width: 600 };
    const box = document.createElement("div");
    const page = box.appendChild(document.createElement("article"));
    Object.defineProperty(page, "clientWidth", { get: () => size.width });
    for (let verse = 1; verse <= 10; verse++) {
      const element = page.appendChild(document.createElement("p"));
      element.setAttribute("data-v", String(verse));
      element.getBoundingClientRect = () =>
        new DOMRect(0, (verse - 1) * size.tall - box.scrollTop, size.width, size.tall);
    }
    const scroll = (top: number) => {
      box.scrollTop = top;
      box.dispatchEvent(new Event("scroll"));
      vi.runAllTimers();
    };
    const narrow = () => {
      size.width = 300;
      size.tall = 80;
      resized();
      box.dispatchEvent(new Event("scroll"));
      vi.runAllTimers();
    };
    return { box, page, scroll, narrow };
  }

  it("keeps the verse at the top there when the text is set narrower", () => {
    const { box, page, scroll, narrow } = text();
    const stop = keepPlace(box, page, "JHN 3");
    scroll(100); // Halfway into verse 3.
    narrow();
    expect(box.scrollTop).toBe(200);
    stop();
  });

  it("keeps the verse last pressed where it is on the screen", () => {
    const { box, page, scroll, narrow } = text();
    const stop = keepPlace(box, page, "JHN 3");
    scroll(100);
    // The top of verse 7, 140px down the screen.
    box.dispatchEvent(new MouseEvent("pointerdown", { clientY: 140 }));
    narrow();
    expect(box.scrollTop).toBe(6 * 80 - 140);
    stop();
  });

  it("finds the place again where the same text is drawn anew in another box", () => {
    const { box, page, scroll } = text();
    const stop = keepPlace(box, page, "JHN 3");
    scroll(100);
    box.scrollTop = 0;
    stop();
    keepPlace(box, page, "JHN 4")();
    expect(box.scrollTop).toBe(0);

    const again = keepPlace(box, page, "JHN 3");
    scroll(100);
    again();
    box.scrollTop = 0;
    keepPlace(box, page, "JHN 3")();
    expect(box.scrollTop).toBe(100);
  });

  it("leaves a chapter at its top there", () => {
    const { box, page, narrow } = text();
    const stop = keepPlace(box, page, "JHN 5");
    narrow();
    expect(box.scrollTop).toBe(0);
    stop();
  });
});
