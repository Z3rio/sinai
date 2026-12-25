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

it("names the file after what it is of", () => {
  expect(pictureName("Reading in December 2026")).toBe("Reading-in-December-2026.png");
});
