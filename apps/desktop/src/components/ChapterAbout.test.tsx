import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type About, useAboutOpen } from "../chapterAbout";
import { ChapterAbout } from "./ChapterAbout";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const guide: About = {
  kind: "guide",
  guide: {
    language: "sv",
    name: "Kapitelguider",
    source: "Skrivna för Sinai",
    nodes: [
      { text: "Markus börjar i full fart." },
      { heading: "section", text: "Vad som händer" },
      {
        text: "1–8",
        reference: { book: "MRK", chapter: 1, verse: 1, end_chapter: 1, end_verse: 8 },
      },
      { text: " Johannes döparen." },
      { heading: "section", text: "Ord att känna till" },
      { text: "Evangelium", marks: ["bold"] },
      { text: ": goda nyheter." },
    ],
  },
};

const outline: About = {
  kind: "outline",
  outline: {
    name: "Matthew Henry's Concise Commentary",
    parts: [
      { text: "The demoniac healed.", verse: 1, end_verse: 20 },
      { text: "The daughter of Jairus raised.", verse: 35, end_verse: 43 },
      { text: "A word without verses.", verse: null, end_verse: null },
    ],
  },
};

const here = { book: "MRK", chapter: 5 };

describe("About this chapter", () => {
  beforeEach(() => {
    localStorage.clear();
    useAboutOpen.setState({ open: true });
  });

  it("shows the guide in its own language, with where it comes from", () => {
    render(<ChapterAbout about={guide} chapter={here} onGo={() => {}} />);
    const section = screen.getByRole("region", { name: "About this chapter" });
    expect(
      within(section).getByText("Markus börjar i full fart.", { selector: "p" }).closest("[lang]"),
    ).toHaveAttribute("lang", "sv");
    expect(within(section).getByRole("heading", { name: "Vad som händer" })).toBeInTheDocument();
    expect(within(section).getByText("Evangelium")).toHaveClass("mark-bold");
    expect(within(section).getByText("Skrivna för Sinai")).toBeInTheDocument();
    // Nothing in it is a verse of the text: reading aloud and the verse in view pass it by.
    expect(section.querySelector("[data-v], [data-verse]")).toBeNull();
  });

  it("goes to the verses of a step", async () => {
    const onGo = vi.fn();
    render(<ChapterAbout about={guide} chapter={here} onGo={onGo} />);
    await userEvent.click(screen.getByRole("button", { name: "Go to verses 1–8" }));
    expect(onGo).toHaveBeenCalledWith({ book: "MRK", chapter: 1, verse: 1, to: 8 });
  });

  it("folds to one line with the point beside it, and stays folded", async () => {
    render(<ChapterAbout about={guide} chapter={here} onGo={() => {}} />);
    const toggle = screen.getByRole("button", { name: /About this chapter/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("region")).not.toHaveAttribute("data-open");
    // Folded, what is inside cannot be reached.
    expect(document.getElementById(toggle.getAttribute("aria-controls") ?? "")).toHaveAttribute(
      "inert",
    );
    expect(toggle).toHaveTextContent("Markus börjar i full fart.");
    expect(localStorage.getItem("bible.chapter-about")).toBe("false");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(localStorage.getItem("bible.chapter-about")).toBe("true");
  });

  it("shows a commentary's outline as steps through the chapter, credited", async () => {
    const onGo = vi.fn();
    render(<ChapterAbout about={outline} chapter={here} onGo={onGo} />);
    expect(screen.getByText("The demoniac healed.")).toBeInTheDocument();
    expect(screen.getByText("A word without verses.")).toBeInTheDocument();
    expect(screen.getByText("From Matthew Henry's Concise Commentary")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Go to verses 35–43" }));
    expect(onGo).toHaveBeenCalledWith({ book: "MRK", chapter: 5, verse: 35, to: 43 });
  });
});
