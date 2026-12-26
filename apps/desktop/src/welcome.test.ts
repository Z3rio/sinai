import { describe, expect, it } from "vitest";
import type { Book } from "./types";
import { BEGINS, beginsAt } from "./welcome";

const book = (code: string, first: number, last: number): Book => ({
  code,
  name: code,
  group: "new_testament",
  chapters: Array.from({ length: last - first + 1 }, (_, at) => first + at),
});

describe("beginsAt", () => {
  it("turns a reader new to the Bible to Mark 1", () => {
    expect(beginsAt([book("MRK", 1, 16), book("JHN", 1, 21)])).toEqual(BEGINS);
  });

  it("leaves the text where it stands in a translation without Mark 1", () => {
    expect(beginsAt([book("JHN", 1, 21)])).toBeNull();
    expect(beginsAt([book("MRK", 2, 16)])).toBeNull();
  });
});
