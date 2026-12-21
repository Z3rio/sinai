import { invoke } from "@tauri-apps/api/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStudy } from "../study";
import type { Book, Reference, Theme, ThemeMention, ThemeNames } from "../types";
import { findThemes, keyPassages, ThemesPane, themeFor, themesByVerse } from "./ThemesPane";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [33, 45] },
  { code: "MAT", name: "Matthew", group: "new_testament", chapters: [5, 6, 18] },
];

const passage = (text: string): Reference => {
  const [book = "", place = ""] = text.split(" ");
  const [chapter, range = ""] = place.split(":");
  const [first, last = first] = range.split("-");
  return {
    book,
    chapter: Number(chapter),
    verse: Number(first),
    end_chapter: Number(chapter),
    end_verse: Number(last),
  };
};

const mention = (verse: number, end: number, topic: string, about: string): ThemeMention => ({
  verse,
  end_verse: end,
  topic,
  about,
});

const matthew6 = [
  mention(1, 34, "Sermon", "Of Jesus, on the mount"),
  mention(9, 13, "Prayer", "The Lord's prayer"),
  mention(12, 12, "Forgiveness", "Of enemies"),
  mention(14, 15, "Forgiveness", "Of enemies"),
];

const forgiveness: Theme = {
  name: "Forgiveness",
  lines: [
    {
      heading: true,
      words: [{ text: "Of enemies" }],
      passages: ["MAT 5:7", "MAT 6:12", "MAT 6:14-15", "GEN 50:19-21"].map(passage),
    },
    { heading: false, words: [{ text: "See " }, { text: "Enemy", topic: "Enemy" }], passages: [] },
    { heading: true, words: [{ text: "Instances of" }], passages: [] },
    {
      heading: false,
      words: [{ text: "Joseph forgives his brothers" }],
      passages: [passage("GEN 45:5-15")],
    },
  ],
};

const index: ThemeNames = {
  info: {
    id: "nave",
    name: "Nave's Topical Bible",
    abbreviation: "Nave",
    language: "en",
    license: "Public domain",
    source: "Orville J. Nave's Topical Bible",
  },
  names: ["Enemy", "Forgiveness", "Forgetting God", "Prayer", "Sermon", "Unforgiving"],
};

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    const asked = args as Record<string, unknown>;
    if (command === "chapter_themes") return asked.chapter === 6 ? matthew6 : [];
    if (command === "theme_names") return index;
    if (command === "theme") return asked.name === "Forgiveness" ? forgiveness : null;
    throw new Error(`unexpected command ${command}`);
  });
});

describe("ThemesPane", () => {
  it("opens the verse being read with the themes that name it, the narrowest first", async () => {
    render(
      <ThemesPane place={{ book: "MAT", chapter: 6, verse: 12 }} onGo={() => {}} books={books} />,
    );

    const open = await screen.findByRole("button", { name: "Verse 12", expanded: true });
    const entry = open.closest("article") as HTMLElement;
    const names = within(entry)
      .getAllByRole("button", { name: /^(Forgiveness|Prayer|Sermon)$/ })
      .map((button) => button.textContent);
    expect(names).toEqual(["Forgiveness", "Prayer", "Sermon"]);
    expect(within(entry).getByText("Of enemies")).toBeInTheDocument();
    // Verse 14 begins a theme too; verse 13 begins none.
    expect(screen.getByRole("button", { name: "Verse 14", expanded: false })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Verse 13" })).not.toBeInTheDocument();
    expect(screen.getByText(/Orville J. Nave/)).toBeInTheDocument();
  });

  it("opens a theme in its lines, goes to its passages, and comes back", async () => {
    const onGo = vi.fn();
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 6, verse: 12 }} onGo={onGo} books={books} />);

    const [named] = await screen.findAllByRole("button", { name: "Forgiveness" });
    await user.click(named as HTMLElement);
    expect(await screen.findByRole("heading", { name: "Forgiveness" })).toBeInTheDocument();
    expect(screen.getByText("Joseph forgives his brothers")).toBeInTheDocument();
    // The book is named once in a run of its passages.
    const run = screen.getByRole("button", { name: "Matthew 5:7" }).closest(".theme-book");
    expect(run?.textContent).toBe("Matthew 5:7, 6:12, 6:14–15");

    await user.click(screen.getByRole("button", { name: "Matthew 6:14–15" }));
    expect(onGo).toHaveBeenCalledWith({ book: "MAT", chapter: 6, verse: 14, to: 15 });

    await user.click(screen.getByRole("button", { name: "Themes of Matthew 6" }));
    expect(await screen.findByRole("button", { name: "Verse 12" })).toBeInTheDocument();
  });

  it("finds a theme by name, those that start with what was typed first", async () => {
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 6 }} onGo={() => {}} books={books} />);

    await user.type(await screen.findByRole("searchbox", { name: "Find a theme" }), "forg");
    const found = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(found).toEqual(["Forgiveness", "Forgetting God", "Unforgiving"]);
    await user.click(screen.getByRole("button", { name: "Forgiveness" }));
    expect(await screen.findByRole("heading", { name: "Forgiveness" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Find a theme" })).toHaveValue("");
  });

  it("says so when the app has no topical index", async () => {
    vi.mocked(invoke).mockImplementation(async (command) =>
      command === "chapter_themes" ? [] : null,
    );
    render(<ThemesPane place={{ book: "MAT", chapter: 6 }} onGo={() => {}} books={books} />);
    expect(await screen.findByText("No topical index is installed.")).toBeInTheDocument();
  });
});

describe("themesByVerse", () => {
  it("lists each theme once a verse, with everything its lines say of it", () => {
    const verses = themesByVerse(
      [mention(3, 5, "Love", "Of God"), mention(4, 4, "Love", "To man"), mention(4, 9, "Joy", "")],
      undefined,
    );
    expect(verses).toEqual([
      [3, [{ topic: "Love", about: ["Of God"] }]],
      [
        4,
        [
          { topic: "Love", about: ["To man", "Of God"] },
          { topic: "Joy", about: [] },
        ],
      ],
    ]);
  });
});

describe("findThemes", () => {
  it("finds nothing for nothing typed", () => {
    expect(findThemes(index.names, "  ")).toEqual([]);
  });
});

describe("themeFor", () => {
  const names = [
    "Anger",
    "Church",
    "Forgiveness",
    "God",
    "Jesus, the Christ",
    "Prayer",
    "Prayerfulness",
    "Word of God",
  ];

  it("finds the theme a question asks about", () => {
    expect(themeFor(names, "forgiveness")).toBe("Forgiveness");
    expect(themeFor(names, "What does the Bible say about anger?")).toBe("Anger");
    expect(themeFor(names, "verses on the word of God")).toBe("Word of God");
    expect(themeFor(names, "churches")).toBe("Church");
    expect(themeFor(names, "jesus")).toBe("Jesus, the Christ");
    expect(themeFor(names, "forgive")).toBe("Forgiveness");
    expect(themeFor(names, "pray")).toBe("Prayer");
  });

  it("finds none for exact words, or a question about nothing", () => {
    expect(themeFor(names, '"anger"')).toBeNull();
    expect(themeFor(names, "ang*")).toBeNull();
    expect(themeFor(names, "what is the")).toBeNull();
    expect(themeFor(names, "shepherd")).toBeNull();
  });
});

describe("keyPassages", () => {
  it("takes at most two passages from a line, in the index's order", () => {
    const found = keyPassages(forgiveness, 3).map(
      ({ passage, about }) => `${passage.book} ${passage.chapter}:${passage.verse} ${about}`,
    );
    expect(found).toEqual([
      "MAT 5:7 Of enemies",
      "MAT 6:12 Of enemies",
      "GEN 45:5 Joseph forgives his brothers",
    ]);
  });
});

describe("a theme asked for from elsewhere", () => {
  it("opens in the pane, once", async () => {
    render(<ThemesPane place={{ book: "MAT", chapter: 6 }} onGo={() => {}} books={books} />);
    act(() => useStudy.setState({ asked: "Forgiveness" }));
    expect(await screen.findByRole("heading", { name: "Forgiveness" })).toBeInTheDocument();
    expect(useStudy.getState().asked).toBeNull();
  });
});
