import { describe, expect, it } from "vitest";
import { excerpt } from "./excerpt";

const text = (segments: { text: string }[]) => segments.map((segment) => segment.text).join("");

describe("excerpt", () => {
  it("leaves a verse whole when the found word comes early", () => {
    const segments = [{ text: "Jesus " }, { text: "wept", hit: true }, { text: "." }];
    expect(excerpt(segments)).toEqual(segments);
  });

  it("starts a long verse shortly before the found word, at the start of a word", () => {
    const opening = "And it came to pass in those days, that there went out a decree from Caesar ";
    const segments = [
      { text: opening },
      { text: "Augustus", hit: true },
      { text: ", that all the world should be taxed." },
    ];
    const short = excerpt(segments, 30);
    expect(text(short)).toBe(
      "\u2026out a decree from Caesar Augustus, that all the world should be taxed.",
    );
    expect(short.find((segment) => "hit" in segment)?.text).toBe("Augustus");
  });

  it("drops whole segments that come before the cut", () => {
    const segments = [
      { text: "The " },
      { text: "LORD", marks: ["divine_name" as const] },
      { text: " spake unto Moses in the wilderness of Sinai, in the tabernacle of the " },
      { text: "congregation", hit: true },
    ];
    const short = excerpt(segments, 20);
    expect(short[0]?.text.startsWith("\u2026")).toBe(true);
    expect(short.some((segment) => segment.text === "LORD")).toBe(false);
    expect(short.at(-1)).toEqual({ text: "congregation", hit: true });
  });
});
