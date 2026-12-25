import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { useAppearance } from "../appearance";
import type { Book } from "../types";
import { Finished } from "./Finished";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JON", name: "Jonah", group: "old_testament", chapters: [1, 2] },
];
const today = new Date().setHours(0, 0, 0, 0);
const yesterday = today - 3_600_000;

test("presses the chapter's number and says it is read, how far the book is, the days in a row and the way on", async () => {
  const [onGo, onClose] = [vi.fn(), vi.fn()];
  const { container } = render(
    <Finished
      books={books}
      read={[{ book: "GEN", chapter: 1, read: yesterday }]}
      place={{ book: "GEN", chapter: 3 }}
      onGo={onGo}
      onClose={onClose}
    />,
  );
  expect(container.querySelector(".finished-stamp")).toHaveTextContent("3");
  expect(container.querySelectorAll(".finished-flecks > i")).toHaveLength(12);
  expect(screen.getByText("Genesis 3 read")).toBeInTheDocument();
  // The figure as it was, which turns over, is not for a screen reader.
  expect(screen.getByText(/of 3 in Genesis/)).toHaveTextContent("2 of 3 in Genesis");
  const marks = [...container.querySelectorAll(".chapter-marks > span")];
  expect(marks.map((mark) => mark.hasAttribute("data-read"))).toEqual([true, false, true]);
  expect(marks.map((mark) => mark.hasAttribute("data-fresh"))).toEqual([false, false, true]);
  expect(container.querySelector(".finished-streak")).toHaveTextContent("2 days in a row");
  expect(screen.queryByText(/A milestone/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Next: Jonah 1" }));
  expect(onGo).toHaveBeenCalledWith({ book: "JON", chapter: 1 });
  expect(onClose).toHaveBeenCalled();
});

test("says nothing of the days in a row to a reader who has them left out", () => {
  useAppearance.getState().set({ streak: "hidden" });
  const { container } = render(
    <Finished
      books={books}
      read={[{ book: "GEN", chapter: 1, read: yesterday }]}
      place={{ book: "GEN", chapter: 3 }}
      onClose={() => {}}
    />,
  );
  useAppearance.getState().set({ streak: "shown" });
  expect(screen.getByText("Genesis 3 read")).toBeInTheDocument();
  expect(container.querySelector(".finished-streak")).toBeNull();
});

test("says nothing of the days in a row for a second chapter of the day", () => {
  const { container } = render(
    <Finished
      books={books}
      read={[{ book: "GEN", chapter: 1, read: today }]}
      place={{ book: "GEN", chapter: 2 }}
      onClose={() => {}}
    />,
  );
  expect(screen.getByText("Genesis 2 read")).toBeInTheDocument();
  expect(container.querySelector(".finished-streak")).toBeNull();
});

test("presses the book's own print for a chapter that finishes it, with a milestone and more flecks", () => {
  const { container } = render(
    <Finished
      books={books}
      read={[{ book: "JON", chapter: 1, read: today }]}
      place={{ book: "JON", chapter: 2 }}
      onClose={() => {}}
    />,
  );
  expect(container.querySelector(".finished-stamp")).toBeNull();
  expect(
    container.querySelector<HTMLElement>(".print")?.style.getPropertyValue("--print-ink"),
  ).toContain("JON");
  expect(container.querySelectorAll(".finished-flecks > i")).toHaveLength(20);
  expect(screen.getByText("Jonah read")).toBeInTheDocument();
  expect(screen.getByText("All 2 chapters")).toBeInTheDocument();
  expect(screen.getByText(/A milestone/)).toHaveTextContent(
    "A milestone: the first book finished.",
  );
  // The last chapter there is leads nowhere.
  expect(screen.queryByRole("button", { name: /Next/ })).toBeNull();
});

test("goes on Escape and on a tap, and a chapter marked by itself can be taken back", async () => {
  const [onUndo, onClose] = [vi.fn(), vi.fn()];
  const card = (
    <Finished
      books={books}
      read={[]}
      place={{ book: "GEN", chapter: 1 }}
      onUndo={onUndo}
      onClose={onClose}
    />
  );
  const { container, rerender } = render(card);
  // The voice that marked it reads on by itself: no way on is offered.
  expect(screen.queryByRole("button", { name: /Next/ })).toBeNull();
  expect(container.querySelector(".finished-streak")).toHaveTextContent("Day one");

  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

  rerender(<div key="again">{card}</div>);
  await userEvent.click(screen.getByText("Genesis 1 read"));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));

  rerender(<div key="once more">{card}</div>);
  await userEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(onUndo).toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(3);
});
