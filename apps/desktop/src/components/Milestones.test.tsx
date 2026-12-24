import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { useReader } from "../store";
import type { Book } from "../types";
import { Milestones } from "./Milestones";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JON", name: "Jonah", group: "old_testament", chapters: [1, 2] },
  { code: "MRK", name: "Mark", group: "new_testament", chapters: [1, 2] },
];
const on = (day: number) => new Date(2026, 11, day, 12).getTime();

test("invites the first chapter before anything is read, and shows no shelf", () => {
  render(<Milestones books={books} read={[]} />);
  const rows = screen.getAllByRole("listitem");
  expect(rows).toHaveLength(1);
  expect(rows[0]).toHaveTextContent("The first chapterMark a chapter as read at its foot");
  expect(screen.queryByText("Books read")).toBeNull();
});

test("lists what is reached with its day, the next one ahead, and the prints of books read", async () => {
  const read = [
    { book: "JON", chapter: 1, read: on(20) },
    { book: "JON", chapter: 2, read: on(21) },
    { book: "GEN", chapter: 1, read: on(22) },
  ];
  render(<Milestones books={books} read={read} />);
  const [milestones, shelf] = screen.getAllByRole("list");
  expect(
    within(milestones as HTMLElement)
      .getAllByRole("listitem")
      .map((row) => row.textContent),
  ).toEqual([
    "The first chapter20 December 2026",
    "The first book finishedJonah21 December 2026",
    "A Gospel finished2 more chapters of Mark",
  ]);

  // Genesis is begun, not finished: it has no place on the shelf.
  const prints = within(shelf as HTMLElement).getAllByRole("button");
  expect(prints.map((print) => print.textContent)).toEqual(["Jonah"]);
  // A print opens its book's page.
  await userEvent.click(prints[0] as HTMLElement);
  expect(useReader.getState().page).toEqual({ kind: "book", book: "JON" });
});
