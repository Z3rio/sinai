import { describe, expect, it, vi } from "vitest";
import {
  type AboutSources,
  guideBlocks,
  languageOf,
  loadAbout,
  OUTLINE_FROM,
  pointOf,
  takesOutline,
  versesLabel,
} from "./chapterAbout";
import type { ChapterGuide, ChapterOutline, ContentNode } from "./types";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const reference = (verse: number, end: number) => ({
  book: "MRK",
  chapter: 1,
  verse,
  end_chapter: 1,
  end_verse: end,
});

const nodes: ContentNode[] = [
  { text: "Mark begins " },
  { text: "at a run", marks: ["italic"] },
  { text: "." },
  { heading: "section", text: "What happens" },
  { text: "1–8", reference: reference(1, 8) },
  { text: " John prepares the way." },
  { break: "paragraph" },
  { text: "9–13", reference: reference(9, 13) },
  { text: " Jesus is baptised." },
  { heading: "section", text: "Why it matters" },
  { text: "See " },
  { text: "2:1–5", reference: { ...reference(1, 5), chapter: 2, end_chapter: 2 } },
  { text: "." },
  { note: "Left out." },
];

const guide: ChapterGuide = {
  language: "en",
  name: "Chapter guides",
  source: "Written for Sinai",
  nodes,
};

const outline: ChapterOutline = {
  name: "Matthew Henry's Concise Commentary",
  parts: [{ text: "The demoniac healed.", verse: 1, end_verse: 20 }],
};

function sources(found: { guide?: ChapterGuide | null; outline?: ChapterOutline | null }) {
  const asked: string[] = [];
  const answer: AboutSources = {
    chapterGuide: async (book, chapter, language) => {
      asked.push(`guide ${book} ${chapter} ${language}`);
      return found.guide ?? null;
    },
    commentaryOutline: async (id, book, chapter) => {
      asked.push(`outline ${id} ${book} ${chapter}`);
      if (found.outline === undefined) throw "There is no commentary.";
      return found.outline;
    },
  };
  return { asked, answer };
}

describe("what is said about a chapter", () => {
  it("is the guide when there is one", async () => {
    const { asked, answer } = sources({ guide, outline });
    expect(await loadAbout("MRK", 1, "en", answer)).toEqual({ kind: "guide", guide });
    expect(asked).toEqual(["guide MRK 1 en"]);
  });

  it("is otherwise the commentary's outline, for an English translation", async () => {
    const { asked, answer } = sources({ outline });
    expect(await loadAbout("MRK", 5, "en-GB", answer)).toEqual({ kind: "outline", outline });
    expect(asked).toEqual(["guide MRK 5 en-GB", `outline ${OUTLINE_FROM} MRK 5`]);
  });

  it("is nothing for Swedish without a guide, which prints its own summary", async () => {
    const { asked, answer } = sources({ outline });
    expect(await loadAbout("JHN", 3, "sv", answer)).toBeNull();
    expect(asked).toEqual(["guide JHN 3 sv"]);
  });

  it("is nothing when neither can be had", async () => {
    expect(await loadAbout("MRK", 1, "en", sources({}).answer)).toBeNull();
    expect(
      await loadAbout("MRK", 1, "en", sources({ outline: { ...outline, parts: [] } }).answer),
    ).toBeNull();
  });

  it("reads the language of a tag", () => {
    expect(languageOf("sv-FI")).toBe("sv");
    expect(languageOf("EN")).toBe("en");
    expect(takesOutline("en-US")).toBe(true);
    expect(takesOutline("und")).toBe(true);
    expect(takesOutline("sv")).toBe(false);
    expect(takesOutline("de")).toBe(false);
  });
});

describe("a guide laid out", () => {
  it("has its point, headings, steps and paragraphs", () => {
    const blocks = guideBlocks(nodes);
    expect(blocks.map((block) => block.kind)).toEqual([
      "point",
      "heading",
      "step",
      "step",
      "heading",
      "paragraph",
    ]);
    const step = blocks[2];
    expect(step?.kind === "step" && step.label).toBe("1–8");
    expect(step?.kind === "step" && step.reference).toEqual(reference(1, 8));
    // The space after the verses is the step's column, not its text.
    expect(step?.kind === "step" && step.content[0]?.text).toBe("John prepares the way.");
    expect(pointOf(blocks)).toBe("Mark begins at a run.");
  });

  it("has no point when it opens with a heading or a step", () => {
    expect(pointOf(guideBlocks([{ heading: "section", text: "Steps" }, { text: "A." }]))).toBe(
      null,
    );
    expect(
      guideBlocks([{ text: "1–8", reference: reference(1, 8) }, { text: " John." }])[0]?.kind,
    ).toBe("step");
    // A reference alone is a paragraph, not a step with nothing in it.
    expect(guideBlocks([{ text: "1–8", reference: reference(1, 8) }])[0]?.kind).toBe("point");
  });

  it("names verses as a range or one", () => {
    expect(versesLabel(1, 20)).toBe("1–20");
    expect(versesLabel(8, 8)).toBe("8");
    expect(versesLabel(8, null)).toBe("8");
  });
});
