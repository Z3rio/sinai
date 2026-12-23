import { invoke } from "@tauri-apps/api/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { Book, ModuleInfo, VerseThere } from "../types";
import { TranslationsPane } from "./TranslationsPane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const books: Book[] = [
  { code: "PSA", name: "Psalms", group: "old_testament", chapters: [51] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [5] },
];

const module = (id: string, name: string, language: string): ModuleInfo => ({
  id,
  name,
  abbreviation: id,
  language,
  license: "Public Domain",
  source: null,
});
const modules = [
  module("bsb", "Berean Standard Bible", "en"),
  module("kjv", "King James Version", "en"),
  module("swe1917", "Svenska 1917", "sv"),
  module("luther", "Luther", "de"),
];

const there = (
  id: string,
  chapter: number,
  verse: number,
  text: string | null,
  sure = true,
): VerseThere => ({ module: id, chapter, verse, text, sure });

const answers: Record<string, VerseThere[]> = {
  "PSA 51:1": [
    there("bsb", 51, 1, "Have mercy on me, O God"),
    there("kjv", 51, 1, "Have mercy upon me, O God"),
    there("swe1917", 51, 3, "Gud, var mig nådig"),
    there("luther", 51, 1, "Ein Psalm Davids", false),
  ],
  "PSA 51:2": [there("bsb", 51, 2, null), there("kjv", 51, 2, "Wash me throughly")],
};

it("shows a verse in every translation, the one being read first, each by its own number", async () => {
  vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
    const { book, chapter, verse, module: from } = args as Record<string, string>;
    expect(from).toBe("kjv");
    if (command === "verse_in_translations") return answers[`${book} ${chapter}:${verse}`];
    if (command === "get_chapter") {
      return { book, chapter, verses: [1, 2].map((number) => ({ number, nodes: [] })) };
    }
    throw new Error(`unexpected command ${command}`);
  });
  const user = userEvent.setup();
  render(
    <TranslationsPane
      place={{ book: "PSA", chapter: 51, verse: 1 }}
      onGo={() => {}}
      books={books}
      translation="kjv"
      modules={modules}
    />,
  );

  const all = await screen.findAllByRole("article");
  expect(all.map((one) => within(one).getByRole("heading").textContent)).toEqual([
    "King James Version",
    "Berean Standard Bible",
    "Svenska 1917 51:3",
    "Luther",
  ]);
  expect(screen.getByText("Gud, var mig nådig")).toHaveAttribute("lang", "sv");
  expect(screen.getAllByText(/counts the verses of this chapter differently/)).toHaveLength(1);

  await user.click(screen.getByRole("button", { name: "Next verse" }));
  expect(await screen.findByText("Wash me throughly")).toBeInTheDocument();
  expect(screen.getByText(/Left out here/)).toBeInTheDocument();
});
