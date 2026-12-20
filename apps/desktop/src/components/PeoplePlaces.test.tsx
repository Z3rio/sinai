import { invoke } from "@tauri-apps/api/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mention, PersonOrPlace, Verse } from "../types";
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

beforeEach(() => {
  mockedInvoke.mockImplementation(async (command, args) => {
    const given = (args ?? {}) as Record<string, unknown>;
    if (command === "chapter_names") {
      return given.book === "MAT" && given.chapter === 1 ? mentions : [];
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

  it("asks for nothing when the translation has no Strong's numbers", async () => {
    render(
      <ChapterText
        verses={[{ number: 16, nodes: [{ text: "Jakob födde Josef, Marias man." }] }]}
        place={{ book: "MAT", chapter: 1 }}
      />,
    );
    expect(await screen.findByText(/Jakob födde Josef/)).toBeInTheDocument();
    expect(mockedInvoke).not.toHaveBeenCalled();
  });
});

describe("the people and places in a chapter", () => {
  it("lists each once with its verses, for a translation without Strong's numbers", async () => {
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

  it("says so when a chapter names no one", async () => {
    render(<PeoplePlacesPane place={{ book: "GEN", chapter: 1 }} onGo={() => {}} />);
    expect(
      await screen.findByText("No one and nowhere is named in this chapter."),
    ).toBeInTheDocument();
  });
});
