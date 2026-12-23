import { invoke } from "@tauri-apps/api/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nameWords } from "../people";
import type { Mention, NamedWord, PersonOrPlace, Verse } from "../types";
import { ChapterText } from "./ChapterText";
import { PeoplePlacesCard } from "./PeoplePlacesCard";
import { PeoplePlacesPane } from "./PeoplePlacesPane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
const mockedInvoke = vi.mocked(invoke);

const josephOfNazareth: PersonOrPlace = {
  id: "Joseph@Mat.1.16-Jhn",
  kind: "person",
  name: "Joseph",
  summary: "Husband of Mary",
  meaning: "increase; addition",
  description: "The husband of Mary, a carpenter of Nazareth (Matt. 1:16).",
  point: null,
  relatives: [
    { relation: "father", id: "Jacob@Mat.1.15-", name: "Jacob" },
    { relation: "partner", id: "Mary@Mat.1.16-Act", name: "Mary" },
  ],
  verses: 14,
  samples: [
    { book: "MAT", chapter: 1, verse: 16 },
    { book: "LUK", chapter: 1, verse: 27 },
  ],
};

const mary: PersonOrPlace = {
  id: "Mary@Mat.1.16-Act",
  kind: "person",
  name: "Mary",
  summary: "Mother of Jesus",
  meaning: null,
  description: null,
  point: null,
  relatives: [],
  verses: 1,
  samples: [{ book: "MAT", chapter: 1, verse: 16 }],
};

const bethlehem: PersonOrPlace = {
  id: "Bethlehem@Gen.35.16-Jhn",
  kind: "place",
  name: "Bethlehem",
  summary: "Tribe of Judah",
  meaning: "house of bread",
  description: "A city in the hill country of Judah.",
  point: { longitude: 35.2, latitude: 31.7 },
  relatives: [],
  verses: 41,
  samples: [{ book: "MAT", chapter: 2, verse: 1 }],
};

const cards: Record<string, PersonOrPlace> = Object.fromEntries(
  [josephOfNazareth, mary, bethlehem].map((card) => [card.id, card]),
);

const mentions: Mention[] = [
  { verse: 16, strong: "G2501", id: "Joseph@Mat.1.16-Jhn", name: "Joseph", kind: "person" },
  { verse: 16, strong: "G3137", id: "Mary@Mat.1.16-Act", name: "Mary", kind: "person" },
  { verse: 18, strong: "G2501", id: "Joseph@Mat.1.16-Jhn", name: "Joseph", kind: "person" },
];

/** The words Svenska 1917's Matthew 1 names them by, as the app finds them. */
const swedishNames: NamedWord[] = [
  { verse: 16, word: "Josef", id: "Joseph@Mat.1.16-Jhn", name: "Joseph", kind: "person" },
  { verse: 16, word: "Marias", id: "Mary@Mat.1.16-Act", name: "Mary", kind: "person" },
  { verse: 18, word: "Maria", id: "Mary@Mat.1.16-Act", name: "Mary", kind: "person" },
  { verse: 18, word: "Josef", id: "Joseph@Mat.1.16-Jhn", name: "Joseph", kind: "person" },
  {
    verse: 19,
    word: "Beth-lehem",
    id: "Bethlehem@Gen.35.16-Jhn",
    name: "Bethlehem",
    kind: "place",
  },
];

beforeEach(() => {
  mockedInvoke.mockImplementation(async (command, args) => {
    const given = (args ?? {}) as Record<string, unknown>;
    if (command === "chapter_names") {
      return given.book === "MAT" && given.chapter === 1 ? mentions : [];
    }
    if (command === "names_in_text") {
      return given.book === "MAT" && given.chapter === 1 && given.module === "swe1917"
        ? swedishNames
        : [];
    }
    if (command === "person_or_place") {
      const found = cards[given.id as string];
      if (found === undefined) throw `there is no person or place ${given.id as string}`;
      return found;
    }
    throw `unknown command ${command}`;
  });
});

afterEach(() => {
  mockedInvoke.mockReset();
});

describe("PeoplePlacesCard", () => {
  it("shows who someone was, opens a relative in the card and goes to a verse", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    render(<PeoplePlacesCard id="Joseph@Mat.1.16-Jhn" onGo={onGo} />);

    expect(await screen.findByRole("heading", { name: "Joseph" })).toBeInTheDocument();
    expect(screen.getByText(/Husband of Mary/)).toBeInTheDocument();
    expect(screen.getByText("increase; addition")).toBeInTheDocument();
    expect(screen.getByText(/a carpenter of Nazareth/)).toBeInTheDocument();
    expect(screen.getByText("(Easton)", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Named in 14 verses")).toBeInTheDocument();
    expect(screen.getByText("and 12 more")).toBeInTheDocument();
    expect(screen.getByText("Married to")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "MAT 1:16" }));
    expect(onGo).toHaveBeenCalledWith({ book: "MAT", chapter: 1, verse: 16 });

    await user.click(screen.getByRole("button", { name: "Mary" }));
    expect(await screen.findByRole("heading", { name: "Mary" })).toBeInTheDocument();
    expect(screen.getByText("Named in one verse")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("heading", { name: "Joseph" })).toBeInTheDocument();
  });

  it("draws a place on the map", async () => {
    render(<PeoplePlacesCard id="Bethlehem@Gen.35.16-Jhn" onGo={() => {}} />);
    // The map's shapes load on their own the first time, which can take a moment in a busy run.
    expect(
      await screen.findByRole("img", { name: "Map: Bethlehem" }, { timeout: 10_000 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/map from Natural Earth/)).toBeInTheDocument();
  });

  it("says so when there is no such person or place", async () => {
    render(<PeoplePlacesCard id="Nobody@Gen.1.1" onGo={() => {}} />);
    expect(await screen.findByText("This could not be found.")).toBeInTheDocument();
  });
});

const matthew: Verse[] = [
  {
    number: 16,
    nodes: [
      { text: "And " },
      { text: "Jacob", strong: ["G2384"] },
      { text: " begat " },
      { text: "Joseph", strong: ["G2501"] },
      { text: " the husband of " },
      { text: "Mary", strong: ["G3137"] },
      { text: "." },
    ],
  },
  {
    number: 17,
    nodes: [
      // Joseph's number, but not in a verse that names him.
      { text: "Joseph", strong: ["G2501"] },
    ],
  },
  {
    number: 18,
    nodes: [
      { text: "his mother " },
      { text: "Mary", strong: ["G3137"] },
      { text: " was espoused to " },
      { text: "Joseph", strong: ["G2501"] },
    ],
  },
];

describe("tapping a name", () => {
  it("marks the names a verse uses for someone, in both layouts", async () => {
    for (const layout of ["verses", "paragraphs"] as const) {
      const { container, unmount } = render(
        <ChapterText verses={matthew} layout={layout} place={{ book: "MAT", chapter: 1 }} />,
      );
      await screen.findAllByText("Joseph");
      await vi.waitFor(() => expect(container.querySelectorAll("[data-name]")).toHaveLength(3));
      const named = [...container.querySelectorAll<HTMLElement>("[data-name]")].map(
        (element) => `${element.textContent} ${element.dataset.name}`,
      );
      expect(named).toEqual([
        "Joseph Joseph@Mat.1.16-Jhn",
        "Mary Mary@Mat.1.16-Act",
        "Joseph Joseph@Mat.1.16-Jhn",
      ]);
      unmount();
    }
  });

  it("opens the card of the person tapped, and closes it with Escape", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ChapterText verses={matthew} place={{ book: "MAT", chapter: 1 }} />,
    );
    await vi.waitFor(() => expect(container.querySelector("[data-name]")).not.toBeNull());
    const joseph = container.querySelector<HTMLElement>('[data-name="Joseph@Mat.1.16-Jhn"]');
    if (joseph === null) throw new Error("Joseph is not marked");

    await user.click(joseph);
    const card = await screen.findByRole("dialog", { name: "Person or place" });
    expect(await within(card).findByRole("heading", { name: "Joseph" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not open a card when the tap ends a selection of words", async () => {
    const { container } = render(
      <ChapterText verses={matthew} place={{ book: "MAT", chapter: 1 }} />,
    );
    await vi.waitFor(() => expect(container.querySelector("[data-name]")).not.toBeNull());
    const mary = container.querySelector<HTMLElement>('[data-name="Mary@Mat.1.16-Act"]');
    if (mary === null) throw new Error("Mary is not marked");

    const range = document.createRange();
    range.selectNodeContents(mary);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    act(() => mary.click());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Without the selection, the same tap opens it.
    window.getSelection()?.removeAllRanges();
    act(() => mary.click());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("asks for the names by their numbers in a translation that has them", async () => {
    const { container } = render(
      <ChapterText verses={matthew} place={{ book: "MAT", chapter: 1 }} module="kjv" />,
    );
    await vi.waitFor(() => expect(container.querySelector("[data-name]")).not.toBeNull());
    expect(mockedInvoke).toHaveBeenCalledWith("chapter_names", {
      book: "MAT",
      chapter: 1,
      module: "kjv",
    });
    expect(mockedInvoke).not.toHaveBeenCalledWith("names_in_text", expect.anything());
  });
});

const svenska: Verse[] = [
  {
    number: 16,
    nodes: [{ text: "Jakob födde Josef, Marias man, och av henne föddes Jesus." }],
  },
  // Josef in a verse where the app found no one: not marked.
  { number: 17, nodes: [{ text: "Josef och Jakob voro där." }] },
  {
    number: 18,
    nodes: [
      // A heading is not part of the verse's words.
      { heading: "section", text: "Josef tager Maria till sig" },
      { text: "Hans moder Maria var trolovad med Josef;" },
      { break: "line", level: 1 },
      { text: "men innan de kommo tillsammans, befanns hon vara havande." },
    ],
  },
  // A name that goes on in small letters after its hyphen, as some translations write them.
  { number: 19, nodes: [{ text: "De kommo till Beth-lehem, ett Kristus-brev." }] },
];

describe("tapping a name in a translation without Strong's numbers", () => {
  it("marks the words the app found, in both layouts", async () => {
    for (const layout of ["verses", "paragraphs"] as const) {
      const { container, unmount } = render(
        <ChapterText
          verses={svenska}
          layout={layout}
          place={{ book: "MAT", chapter: 1 }}
          module="swe1917"
        />,
      );
      await vi.waitFor(() => expect(container.querySelectorAll("[data-name]")).toHaveLength(5));
      const named = [...container.querySelectorAll<HTMLElement>("[data-name]")].map(
        (element) => `${element.textContent} ${element.dataset.name}`,
      );
      expect(named).toEqual([
        "Josef Joseph@Mat.1.16-Jhn",
        "Marias Mary@Mat.1.16-Act",
        "Maria Mary@Mat.1.16-Act",
        "Josef Joseph@Mat.1.16-Jhn",
        "Beth-lehem Bethlehem@Gen.35.16-Jhn",
      ]);
      expect(container.textContent).toContain("De kommo till Beth-lehem, ett Kristus-brev.");
      // The text itself is unchanged around the marked words.
      expect(container.textContent).toContain("Jakob födde Josef, Marias man, och av henne");
      unmount();
    }
    expect(mockedInvoke).not.toHaveBeenCalledWith("chapter_names", expect.anything());
  });

  it("opens the card of the person tapped", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ChapterText verses={svenska} place={{ book: "MAT", chapter: 1 }} module="swe1917" />,
    );
    await vi.waitFor(() => expect(container.querySelector("[data-name]")).not.toBeNull());
    const maria = container.querySelector<HTMLElement>('[data-name="Mary@Mat.1.16-Act"]');
    if (maria === null) throw new Error("Maria is not marked");

    await user.click(maria);
    const card = await screen.findByRole("dialog", { name: "Person or place" });
    expect(await within(card).findByRole("heading", { name: "Mary" })).toBeInTheDocument();
  });
});

describe("the words a name is looked for among", () => {
  it("are runs of letters, with capitalised words joined by a hyphen kept together", () => {
    const text = "från Beer-Seba till Dan, ett Kristus-brev; Abed-Nego 12";
    expect(nameWords(text).map(({ start, end }) => text.slice(start, end))).toEqual([
      "från",
      "Beer-Seba",
      "till",
      "Dan",
      "ett",
      "Kristus",
      "brev",
      "Abed-Nego",
      "12",
    ]);
  });
});

describe("the people and places in a chapter", () => {
  it("lists each once with its verses", async () => {
    const user = userEvent.setup();
    render(<PeoplePlacesPane place={{ book: "MAT", chapter: 1 }} onGo={() => {}} />);

    const list = await screen.findByRole("list");
    const names = within(list).getAllByRole("button");
    expect(names.map((name) => name.textContent)).toEqual([
      "JosephPerson, verses 16, 18",
      "MaryPerson, verse 16",
    ]);

    await user.click(names[0] as HTMLElement);
    expect(await screen.findByRole("heading", { name: "Joseph" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("heading", { name: "Joseph" })).not.toBeInTheDocument();
  });

  it("tells two of one name apart", async () => {
    mockedInvoke.mockResolvedValueOnce([
      { verse: 4, strong: "G2491", id: "a", name: "John", kind: "person", about: "Prophet" },
      { verse: 19, strong: "G2491", id: "b", name: "John", kind: "person", about: "Apostle" },
      { verse: 20, strong: "G490", id: "c", name: "Antioch", kind: "place", about: "In Pisidia" },
    ] satisfies Mention[]);
    render(<PeoplePlacesPane place={{ book: "MRK", chapter: 1 }} onGo={() => {}} />);
    const names = within(await screen.findByRole("list")).getAllByRole("button");
    expect(names.map((name) => name.textContent)).toEqual([
      "JohnProphet, verse 4",
      "JohnApostle, verse 19",
      "AntiochPlace, In Pisidia, verse 20",
    ]);
  });

  it("says so when a chapter names no one", async () => {
    render(<PeoplePlacesPane place={{ book: "GEN", chapter: 1 }} onGo={() => {}} />);
    expect(
      await screen.findByText("No one and nowhere is named in this chapter."),
    ).toBeInTheDocument();
  });
});
