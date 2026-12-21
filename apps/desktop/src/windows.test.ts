import { describe, expect, it } from "vitest";
import { ownWindowOf } from "./remember";

describe("a window of its own", () => {
  it("is told by its address which text it shows", () => {
    expect(ownWindowOf("?window=pane-2&translation=web&book=JHN&chapter=3")).toEqual({
      label: "pane-2",
      translation: "web",
      location: { book: "JHN", chapter: 3 },
    });
  });

  it("is the main window when the address says nothing whole", () => {
    expect(ownWindowOf("")).toBeNull();
    expect(ownWindowOf("?window=pane-2&translation=web&book=JHN")).toBeNull();
    expect(ownWindowOf("?window=pane-2&translation=web&book=JHN&chapter=0")).toBeNull();
    expect(ownWindowOf("?translation=web&book=JHN&chapter=3")).toBeNull();
  });
});
