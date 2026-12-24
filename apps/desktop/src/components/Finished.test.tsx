import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Book } from "../types";
import { Finished } from "./Finished";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JON", name: "Jonah", group: "old_testament", chapters: [1, 2] },
];
const now = new Date(2026, 11, 24, 12).getTime();

test("presses the chapter's number, says how far the book has come and fills its mark", () => {
  const read = [{ book: "GEN", chapter: 1, read: now - 1000 }];
  const { container } = render(
    <Finished books={books} read={read} place={{ book: "GEN", chapter: 3 }} at={now} />,
  );
  expect(container.querySelector(".finished-stamp")).toHaveTextContent("3");
  expect(screen.getByText(/of 3 in Genesis/)).toHaveTextContent("2 of 3 in Genesis", {
    // The count as it was, which turns over, is not for a screen reader.
    normalizeWhitespace: true,
  });
  const marks = [...container.querySelectorAll(".chapter-marks > span")];
  expect(marks.map((mark) => mark.hasAttribute("data-read"))).toEqual([true, false, true]);
  expect(marks.map((mark) => mark.hasAttribute("data-fresh"))).toEqual([false, false, true]);
  expect(screen.queryByText(/A milestone/)).toBeNull();
});

test("presses the book's own print when the chapter finishes the book, and says a milestone", () => {
  const read = [{ book: "JON", chapter: 1, read: now - 1000 }];
  const { container } = render(
    <Finished
      books={books}
      read={read}
      place={{ book: "JON", chapter: 2 }}
      at={now}
      title="Jonah 2 marked as read"
    />,
  );
  expect(container.querySelector(".finished-stamp")).toBeNull();
  expect(
    container.querySelector<HTMLElement>(".print")?.style.getPropertyValue("--print-ink"),
  ).toContain("JON");
  expect(screen.getByText("Jonah 2 marked as read")).toBeInTheDocument();
  expect(screen.getByText("Jonah read")).toBeInTheDocument();
  expect(screen.getByText("All 2 chapters")).toBeInTheDocument();
  expect(screen.getByText(/A milestone/)).toHaveTextContent(
    "A milestone: the first book finished.",
  );
});
