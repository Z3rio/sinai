import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { useAppearance } from "../appearance";
import { notesInitialState, useNotes } from "../notes";
import { useReader } from "../store";
import type { Book, ReadChapter } from "../types";
import { Milestones, NextMilestone } from "./Milestones";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JON", name: "Jonah", group: "old_testament", chapters: [1, 2] },
  { code: "MRK", name: "Mark", group: "new_testament", chapters: [1, 2] },
];
const on = (day: number) => new Date(2026, 11, day, 12).getTime();
const read: ReadChapter[] = [
  { book: "JON", chapter: 1, read: on(20) },
  { book: "JON", chapter: 2, read: on(21) },
  { book: "GEN", chapter: 1, read: on(22) },
];
const tiles = () =>
  within(screen.getAllByRole("list")[0] as HTMLElement)
    .getAllByRole("listitem")
    .map((tile) => tile.textContent);
const inked = (name: RegExp) =>
  !screen.getByRole("button", { name }).querySelector(".print")?.hasAttribute("data-ahead");

afterEach(() => {
  useNotes.setState(notesInitialState);
  useAppearance.getState().set({ streak: "shown" });
});

test("shows every milestone ahead before anything is read, the first chapter first, and no shelf", () => {
  render(<Milestones books={books} read={[]} />);
  expect(screen.getByRole("heading", { name: /^Milestones/ })).toHaveTextContent("0 of 17");
  expect(tiles()).toHaveLength(17);
  expect(tiles()[0]).toBe("The first chapterMark a chapter as read at its foot");
  expect(inked(/^The first chapter/)).toBe(false);
  expect(screen.queryByText("Books read")).toBeNull();
});

test("shows what is reached in colour with its day, then what is ahead, the nearest first", () => {
  render(<Milestones books={books} read={read} />);
  expect(screen.getByRole("heading", { name: /^Milestones/ })).toHaveTextContent("2 of 17");
  expect(tiles().slice(0, 5)).toEqual([
    "The first chapter20 December 2026",
    "The first book finished21 December 2026 \u00b7 Jonah",
    "A Gospel finished2 more chapters of Mark",
    "The New Testament2 more chapters",
    "7 days of reading4 more days of reading",
  ]);
  expect(inked(/^The first book finished/)).toBe(true);
  expect(inked(/^A Gospel finished/)).toBe(false);
  // Each has its own print, and one ahead a meter of how far it has come.
  const days = screen.getByRole("button", { name: /^7 days of reading/ });
  expect(
    days.querySelector<HTMLElement>(".print")?.style.getPropertyValue("--print-ink"),
  ).toContain("days-7");
  expect(days.querySelector<HTMLElement>(".meter > span")?.style.width).toMatch(/^42\.857/);
});

test("says what a milestone is for when it is pressed, and takes it back at a second press", async () => {
  render(<Milestones books={books} read={read} />);
  const tile = screen.getByRole("button", { name: /^7 days in a row/ });
  expect(tile).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(tile);
  expect(tile).toHaveAttribute("aria-expanded", "true");
  expect(tile).toHaveTextContent("One day of rest in any seven does not end a row.");
  // One at a time.
  await userEvent.click(screen.getByRole("button", { name: /^The first chapter/ }));
  expect(tile).not.toHaveTextContent("One day of rest");
  expect(screen.getByText("Mark a chapter as read at its foot.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /^The first chapter/ }));
  expect(screen.queryByText("Mark a chapter as read at its foot.")).toBeNull();
});

test("leaves the days in a row out for a reader who has them left out", () => {
  useAppearance.getState().set({ streak: "hidden" });
  render(<Milestones books={books} read={read} />);
  expect(tiles()).toHaveLength(13);
  expect(tiles().some((tile) => tile?.includes("in a row"))).toBe(false);
  expect(screen.getByRole("button", { name: /^7 days of reading/ })).toBeInTheDocument();
});

test("shelves the prints of the books read through, each opening its book", async () => {
  render(<Milestones books={books} read={read} />);
  // Genesis is begun, not finished: it has no place on the shelf.
  const shelf = within(screen.getAllByRole("list")[1] as HTMLElement).getAllByRole("button");
  expect(shelf.map((print) => print.textContent)).toEqual(["Jonah"]);
  await userEvent.click(shelf[0] as HTMLElement);
  expect(useReader.getState().page).toEqual({ kind: "book", book: "JON" });
});

test("puts the nearest milestone ahead on Today, with how far it is, and leads to them all", async () => {
  useNotes.setState({ progress: { ...notesInitialState.progress, read } });
  render(<NextMilestone books={books} now={on(22)} />);
  const row = screen.getByRole("button", {
    name: "Next milestone: A Gospel finished. 2 more chapters of Mark",
  });
  expect(row).toHaveTextContent("Next milestoneA Gospel finished2 more chapters of Mark");
  expect(row.querySelector(".print")).toHaveAttribute("data-ahead");
  await userEvent.click(row);
  expect(useReader.getState().page).toEqual({ kind: "home", place: "stats" });
});
