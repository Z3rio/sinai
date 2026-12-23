import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Print } from "./Print";

const introductions = import.meta.glob<Record<string, unknown>>("../content/introductions/*.json", {
  eager: true,
  import: "default",
});
const books = Object.values(introductions).flatMap(Object.keys);

test("every book with an introduction has a print, for light and for dark", () => {
  expect(books).toHaveLength(82);
  const without = books.filter((book) => {
    const print = render(<Print book={book} />).container.querySelector<HTMLElement>(".print");
    return ["--print-ink", "--print-paper"].some(
      (mask) => !print?.style.getPropertyValue(mask).includes(`${book}`),
    );
  });
  expect(without).toEqual([]);
});

test("a book without a print shows nothing", () => {
  expect(render(<Print book="PS2" />).container).toBeEmptyDOMElement();
});
