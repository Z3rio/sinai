import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { smallCapitals } from "../text";
import { ChapterText } from "./ChapterText";

describe("ChapterText", () => {
  it("sets the divine name in small capitals and words of Jesus apart", () => {
    render(
      <ChapterText
        verses={[
          {
            number: 1,
            nodes: [
              { break: "line", level: 1 },
              { text: "The " },
              { text: "LORD", marks: ["divine_name"] },
              { text: " is my shepherd;" },
              { break: "line", level: 2 },
              { text: "Follow me.", marks: ["words_of_jesus"] },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByText("Lord")).toHaveClass("mark-divine-name");
    expect(screen.getByText("Follow me.")).toHaveClass("mark-words-of-jesus");
    expect(screen.getByText("Follow me.").closest("p")).toHaveAttribute("data-level", "2");
  });

  it("sets a chapter's summary apart from the text, in either layout", () => {
    const verses = [
      {
        number: 1,
        nodes: [
          { heading: "summary" as const, text: "Syndafallet." },
          { break: "paragraph" as const },
          { text: "Men ormen var listigare." },
        ],
      },
    ];
    for (const layout of ["verses", "paragraphs"] as const) {
      const { unmount } = render(<ChapterText verses={verses} layout={layout} />);
      const summary = screen.getByText("Syndafallet.");
      expect(summary).toHaveClass("scripture-summary");
      expect(summary.tagName).toBe("P");
      expect(summary.closest("[data-v]")).toBeNull();
      unmount();
    }
  });

  it("lowers all but the first letter of each word", () => {
    expect(smallCapitals("LORD GOD's")).toBe("Lord God's");
  });
});
