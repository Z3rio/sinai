import { describe, expect, it } from "vitest";
import { later, NEWS, type News, newsFor } from "./news";

const list: News[] = [
  { version: "0.4.0", lines: [{ text: "Four." }] },
  { version: "0.3.10", lines: [{ text: "Ten." }] },
  { version: "0.3.9", lines: [{ text: "Nine." }] },
];

describe("later", () => {
  it("compares versions by their numbers, not their letters", () => {
    expect(later("0.3.10", "0.3.9")).toBe(true);
    expect(later("0.3.9", "0.3.10")).toBe(false);
    expect(later("0.4.0", "0.3.22")).toBe(true);
    expect(later("1.0.0", "0.9.9")).toBe(true);
    expect(later("0.3.9", "0.3.9")).toBe(false);
  });
});

describe("newsFor", () => {
  it("says the newest thing written since the version last seen", () => {
    expect(newsFor("0.3.9", "0.3.10", list)?.version).toBe("0.3.10");
    expect(newsFor("0.3.8", "0.3.10", list)?.version).toBe("0.3.10");
    expect(newsFor("0.3.8", "0.3.9", list)?.version).toBe("0.3.9");
  });

  it("says nothing when the version has not changed, or nothing is written for it", () => {
    expect(newsFor("0.3.10", "0.3.10", list)).toBeNull();
    expect(newsFor("0.3.10", "0.3.11", list)).toBeNull();
    expect(newsFor("0.4.0", "0.3.10", list)).toBeNull();
  });

  it("is never ahead of the app itself", () => {
    expect(newsFor("0.3.9", "0.3.11", list)?.version).toBe("0.3.10");
  });

  it("says the newest it has to a reader whose last version is not known", () => {
    expect(newsFor(null, "0.3.10", list)?.version).toBe("0.3.10");
    expect(newsFor(null, "0.3.8", list)).toBeNull();
  });
});

describe("the list", () => {
  it("is the newest first, two or three lines at most, and a way has somewhere to go", () => {
    for (const [at, entry] of NEWS.entries()) {
      const before = NEWS[at + 1];
      if (before !== undefined) expect(later(entry.version, before.version)).toBe(true);
      expect(entry.lines.length).toBeGreaterThan(0);
      expect(entry.lines.length).toBeLessThanOrEqual(3);
      for (const line of entry.lines) expect(line.way === undefined).toBe(line.to === undefined);
    }
  });
});
