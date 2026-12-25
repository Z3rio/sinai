import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { useAppearance } from "../appearance";
import type { Book, ReadChapter } from "../types";
import { LookBackOffer, LookBackWays } from "./LookBack";
import { usePicture } from "./VersePicture";

const books: Book[] = [
  {
    code: "PSA",
    name: "Psalms",
    group: "old_testament",
    chapters: Array.from({ length: 150 }, (_, index) => index + 1),
  },
  { code: "JON", name: "Jonah", group: "old_testament", chapters: [1, 2, 3, 4] },
];
const at = (date: string) => new Date(`${date}T12:00`).getTime();
/** A psalm a day through the days of a month given. */
const psalms = (month: string, days: number[]): ReadChapter[] =>
  days.map((day) => ({
    book: "PSA",
    chapter: day,
    read: at(`${month}-${String(day).padStart(2, "0")}`),
  }));
const twelve = psalms("2026-06", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

afterEach(() => {
  act(() => usePicture.getState().close());
  localStorage.clear();
});

test("offers the year around its end, with what it came to, and opens it as a picture", async () => {
  render(<LookBackOffer books={books} read={twelve} now={at("2026-12-25")} />);
  expect(screen.getByText("Your 2026 in Sinai")).toBeInTheDocument();
  expect(screen.getByText(/12 chapters on 12 days/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "See it" }));
  expect(usePicture.getState().pictured).toMatchObject({
    back: { period: { id: "2026" }, chapters: 12, read: 12, row: 12 },
    // In the colour of the part most was read in, which is named.
    book: "PSA",
    most: "Psalms",
  });
});

test("leaves the days in a row off the picture of a reader who has them left out", async () => {
  useAppearance.getState().set({ streak: "hidden" });
  render(<LookBackOffer books={books} read={twelve} now={at("2026-12-25")} />);
  await userEvent.click(screen.getByRole("button", { name: "See it" }));
  expect(usePicture.getState().pictured).toMatchObject({ back: { chapters: 12, row: 0 } });
  useAppearance.getState().set({ streak: "shown" });
});

test("offers the month just ended in the first days of the next", () => {
  const read = psalms("2026-06", [1, 2, 3, 4, 5]);
  const { unmount } = render(<LookBackOffer books={books} read={read} now={at("2026-07-03")} />);
  expect(screen.getByText("Your June in Sinai")).toBeInTheDocument();
  unmount();

  render(<LookBackOffer books={books} read={read} now={at("2026-07-04")} />);
  expect(screen.queryByText("A look back")).toBeNull();
});

test("offers nothing made of too little, and nothing out of season", () => {
  const { unmount } = render(
    <LookBackOffer books={books} read={twelve.slice(1)} now={at("2026-12-25")} />,
  );
  expect(screen.queryByText("A look back")).toBeNull();
  unmount();

  render(<LookBackOffer books={books} read={twelve} now={at("2026-12-19")} />);
  expect(screen.queryByText("A look back")).toBeNull();
});

test("stays away once put away, until there is another to offer", async () => {
  const { unmount } = render(<LookBackOffer books={books} read={twelve} now={at("2026-12-25")} />);
  await userEvent.click(screen.getByRole("button", { name: "Not now" }));
  expect(screen.queryByText("A look back")).toBeNull();
  unmount();

  const again = render(<LookBackOffer books={books} read={twelve} now={at("2027-01-02")} />);
  expect(screen.queryByText("A look back")).toBeNull();
  again.unmount();

  // The year put away says nothing about the month that follows it.
  const january = psalms("2027-01", [20, 21, 22, 23, 24]);
  render(<LookBackOffer books={books} read={january} now={at("2027-02-01")} />);
  expect(screen.getByText("Your January in Sinai")).toBeInTheDocument();
});

test("makes this month and this year a picture whenever asked, where something was read", async () => {
  const { unmount } = render(<LookBackWays books={books} read={twelve} now={at("2026-08-14")} />);
  // Nothing was read in August.
  expect(screen.queryByRole("button", { name: "This month" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "This year" }));
  expect(usePicture.getState().pictured).toMatchObject({ back: { period: { id: "2026" } } });
  unmount();

  render(<LookBackWays books={books} read={[]} now={at("2026-08-14")} />);
  expect(screen.queryByText("As a picture")).toBeNull();
});
