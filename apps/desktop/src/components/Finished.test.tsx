import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  // It reached no milestone, and brought one near: only that is said.
  expect(container.querySelector(".finished-milestones")).toBeNull();
  expect(container.querySelector(".finished-ahead")).toHaveTextContent(
    /^1 more chapter of Genesis to finish the first book\.$/,
  );
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Next: Jonah 1" }));
  expect(onGo).toHaveBeenCalledWith({ book: "JON", chapter: 1 });
  expect(onClose).toHaveBeenCalled();
});

test("names a day of rest in the row, which is why it grew by two", () => {
  // Read three days ago and the day after, yesterday rested on: today's chapter makes four.
  const { container } = render(
    <Finished
      books={books}
      read={[
        { book: "GEN", chapter: 1, read: today - 60 * 3_600_000 },
        { book: "GEN", chapter: 2, read: today - 36 * 3_600_000 },
      ]}
      place={{ book: "GEN", chapter: 3 }}
      onClose={vi.fn()}
    />,
  );
  expect(container.querySelector(".finished-streak")).toHaveTextContent(
    "4 days in a row, 1 of rest",
  );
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
  // The milestone's own print is pressed in beside its name and a quiet line, and the next is named.
  const plate = container.querySelector<HTMLElement>(".finished-milestone");
  expect(plate).toHaveTextContent(
    "The first book finishedRead from its first chapter to its last.",
  );
  expect(
    plate?.querySelector<HTMLElement>(".print")?.style.getPropertyValue("--print-ink"),
  ).toContain("first-book");
  expect(container.querySelector(".finished-also")).toBeNull();
  expect(container.querySelector(".finished-ahead")).toHaveTextContent(
    /^Next milestone: 6 more days of reading to 7\.$/,
  );
  expect(container.textContent).not.toContain("!");
  // The last chapter there is leads nowhere.
  expect(screen.queryByRole("button", { name: /Next/ })).toBeNull();
});

test("presses the greatest of several milestones reached at once, and names the others under it", () => {
  const mark: Book[] = [{ code: "MRK", name: "Mark", group: "new_testament", chapters: [1, 2] }];
  const { container } = render(
    <Finished
      books={mark}
      read={[{ book: "MRK", chapter: 1, read: today }]}
      place={{ book: "MRK", chapter: 2 }}
      onClose={() => {}}
    />,
  );
  expect(container.querySelectorAll(".finished-milestone")).toHaveLength(1);
  expect(container.querySelector(".finished-milestone")).toHaveTextContent(
    "The New TestamentFrom Matthew to Revelation.",
  );
  const also = container.querySelector<HTMLElement>(".finished-also");
  expect(also).toHaveTextContent("Also reached: a Gospel finished and the first book finished.");
  expect(
    [...(also?.querySelectorAll<HTMLElement>(".print") ?? [])].map((print) =>
      print.style.getPropertyValue("--print-ink").replace(/^.*\/|[-.].*$/g, ""),
    ),
  ).toEqual(["gospel", "first"]);
});

test("says nothing of a row of days reached to a reader who has the days in a row left out", () => {
  const days = [1, 2, 3, 4, 5, 6].map((ago) => ({
    book: "JON",
    chapter: ago,
    read: new Date(today).setDate(new Date(today).getDate() - ago),
  }));
  const card = () => (
    <Finished books={books} read={days} place={{ book: "GEN", chapter: 1 }} onClose={() => {}} />
  );
  const shown = render(card());
  expect(shown.container.querySelector(".finished-milestone")).toHaveTextContent("7 days in a row");
  expect(shown.container.querySelector(".finished-also")).toHaveTextContent(
    "Also reached: 7 days of reading.",
  );
  shown.unmount();

  useAppearance.getState().set({ streak: "hidden" });
  const { container } = render(card());
  useAppearance.getState().set({ streak: "shown" });
  expect(container.querySelector(".finished-milestone")).toHaveTextContent("7 days of reading");
  expect(container.querySelector(".finished-also")).toBeNull();
  expect(container.textContent).not.toContain("in a row");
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

test("waits for a key when the chapter was marked from the keyboard, and goes by itself from the first that is not Tab", () => {
  vi.useFakeTimers();
  try {
    const [byPointer, byKeys, sentAway] = [vi.fn(), vi.fn(), vi.fn()];
    // Long enough for it to have gone by itself, and then for its going.
    const pass = () => {
      act(() => void vi.advanceTimersByTime(20_000));
      act(() => void vi.advanceTimersByTime(1_000));
    };
    const card = (waits: boolean, onClose: () => void) => (
      <Finished
        books={books}
        read={[]}
        place={{ book: "GEN", chapter: 1 }}
        waits={waits}
        onClose={onClose}
      />
    );
    // Marked with a pointer: gone by itself, as ever.
    const pointer = render(card(false, byPointer));
    pass();
    expect(byPointer).toHaveBeenCalledTimes(1);
    pointer.unmount();

    // Marked with Enter: it stays, also while Tab is on its way and the key is still held.
    const keys = render(card(true, byKeys));
    pass();
    fireEvent.keyDown(window, { key: "Enter", repeat: true });
    fireEvent.keyDown(window, { key: "Tab" });
    fireEvent.keyDown(window, { key: "Shift" });
    fireEvent.keyDown(window, { key: "Control" });
    pass();
    expect(byKeys).not.toHaveBeenCalled();
    // It took no focus when it came.
    expect(keys.container.contains(document.activeElement)).toBe(false);
    // Any other key and the reader has gone on: it goes by itself from then.
    fireEvent.keyDown(window, { key: "ArrowDown" });
    expect(byKeys).not.toHaveBeenCalled();
    pass();
    expect(byKeys).toHaveBeenCalledTimes(1);
    keys.unmount();

    // Escape sends a waiting one away at once, as it does any other.
    render(card(true, sentAway));
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => void vi.advanceTimersByTime(1_000));
    act(() => void vi.advanceTimersByTime(1_000));
    expect(sentAway).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
