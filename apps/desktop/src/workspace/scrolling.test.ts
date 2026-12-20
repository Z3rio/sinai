import { describe, expect, it } from "vitest";
import { anchorAt, lineOf, type Span } from "./scrolling";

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
