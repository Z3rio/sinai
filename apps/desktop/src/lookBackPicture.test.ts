import { expect, it } from "vitest";
import { figuresOf } from "./lookBackPicture";
import { lookBackOf, periodOf } from "./stats";
import { pictureName } from "./versePicture";

const at = (date: string) => new Date(`${date}T12:00`).getTime();

it("sets out only the figures there is some of, each in its own number", () => {
  const one = lookBackOf(
    [],
    [{ book: "JON", chapter: 1, read: at("2026-12-01") }],
    periodOf("month", "2026-12-24"),
    "2026-12-24",
  );
  // No book finished, and one day is no row.
  expect(figuresOf(one)).toEqual([
    ["1", "chapter read"],
    ["1", "day of reading"],
  ]);

  expect(figuresOf({ ...one, chapters: 1189, read: 300, books: 1, row: 42 })).toEqual([
    ["1,189", "chapters read"],
    ["300", "days of reading"],
    ["1", "book finished"],
    ["42", "days in a row"],
  ]);
});

it("names the days of rest in a row, so that it adds up beside the days read", () => {
  const read = [1, 2, 3, 5, 6, 7, 8, 9, 10, 12].map((day) => ({
    book: "PSA",
    chapter: day,
    read: at(`2026-12-${String(day).padStart(2, "0")}`),
  }));
  const back = lookBackOf([], read, periodOf("month", "2026-12-24"), "2026-12-24");
  // Ten days read, and the 4th and the 11th rested on: twelve days in a row.
  expect(figuresOf(back)).toEqual([
    ["10", "chapters read"],
    ["10", "days of reading"],
    ["12", "days in a row, 2 of rest"],
  ]);
});

it("names the file after what it is of", () => {
  expect(pictureName("Reading in December 2026")).toBe("Reading-in-December-2026.png");
});
