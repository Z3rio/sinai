import { expect, it } from "vitest";
import { STORIES } from "./index";
import { BEFORE, offeredBefore } from "./seen";

const films = ["genesis-1", "made-up"];

it("takes what the device kept as what the reader has been offered", () => {
  expect(offeredBefore(["genesis-1"], false, films)).toEqual(["genesis-1"]);
  // So a film that has come since is not among them, and is new.
  expect(offeredBefore(["genesis-1"], false, films)).not.toContain("made-up");
  // What is kept is only read: anything else in it is passed over.
  expect(offeredBefore(["genesis-1", 4, null], true, films)).toEqual(["genesis-1"]);
});

it("offers someone new every film, so that none of them is news", () => {
  expect(offeredBefore(null, true, films)).toEqual(films);
});

it("takes a reader from before the list was kept to have seen the films of that time", () => {
  expect(offeredBefore(null, false, films)).toBe(BEFORE);
  expect(offeredBefore("0.3.29", false, films)).toBe(BEFORE);
  // Those films are all still there, and a film made since is not written among them.
  const now = Object.values(STORIES).map((story) => story?.folder);
  for (const film of BEFORE) expect(now).toContain(film);
  expect(BEFORE).toHaveLength(17);
});
