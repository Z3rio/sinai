import { invoke } from "@tauri-apps/api/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStudy } from "../study";
import type { Book, Reference, Theme, ThemeMention, ThemeNames } from "../types";
import {
  askedTheme,
  findThemes,
  keyPassages,
  ThemesPane,
  themeFor,
  themesByVerse,
} from "./ThemesPane";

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
  best: ["MAT 6:14-15", "GEN 45:5-15", "MAT 5:7"].map(passage),
};

/** A name Nave has only to lead to another. */
const pardon: Theme = {
  name: "Pardon",
  lines: [
    {
      heading: true,
      words: [{ text: "See " }, { text: "Forgiveness", topic: "Forgiveness" }],
      passages: [],
    },
  ],
  best: [],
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
  names: [
    "Covetousness",
    "Enemy",
    "Forgetting God",
    "Forgiveness",
    "Pardon",
    "Prayer",
    "Sermon",
    "Unforgiving",
  ],
  groups: [
    { heading: "A good heart", topics: [{ name: "Forgiveness", topic: "Forgiveness" }] },
    { heading: "Sins and struggles", topics: [{ name: "Greed", topic: "Covetousness" }] },
  ],
};

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    const asked = args as Record<string, unknown>;
    if (command === "chapter_themes") return asked.chapter === 6 ? matthew6 : [];
    if (command === "theme_names") return index;
    if (command === "theme") {
      return asked.name === "Forgiveness" ? forgiveness : asked.name === "Pardon" ? pardon : null;
    }
    throw new Error(`unexpected command ${command}`);
  });
});

describe("ThemesPane", () => {
  it("opens at the whole Bible's themes, by the names readers know, and leads to them all", async () => {
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 6 }} onGo={() => {}} books={books} />);

    expect(await screen.findByRole("heading", { name: "Sins and struggles" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All 8 themes, A to Z" }));
    expect(screen.getByRole("button", { name: "Covetousness" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "F" }));
    const names = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(names).toEqual(["Forgetting God", "Forgiveness"]);
    await user.click(screen.getByRole("button", { name: "Most looked for" }));

    await user.click(screen.getByRole("button", { name: "Greed" }));
    expect(await screen.findByRole("heading", { name: "Greed" })).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith("theme", { name: "Covetousness", module: "" });
  });

  it("opens the verse being read with the themes that name it, the narrowest first", async () => {
    render(
      <ThemesPane place={{ book: "MAT", chapter: 6, verse: 12 }} onGo={() => {}} books={books} />,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Matthew 6" }));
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

  it("opens a theme at its key verses, goes to them, and leads on to other themes", async () => {
    const onGo = vi.fn();
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 5, verse: 7 }} onGo={onGo} books={books} />);

    await user.click(await screen.findByRole("button", { name: "Forgiveness" }));
    const verses = await screen.findAllByRole("button", { name: /^(Matthew|Genesis) / });
    expect(verses.map((verse) => verse.querySelector(".passage-name")?.textContent)).toEqual([
      "Matthew 6:14–15",
      "Genesis 45:5–15",
      "Matthew 5:7",
    ]);
    // The one being read is marked.
    expect(verses[2]).toHaveAttribute("aria-current", "location");
    await user.click(verses[1] as HTMLElement);
    expect(onGo).toHaveBeenCalledWith({ book: "GEN", chapter: 45, verse: 5, to: 15 });

    await user.click(screen.getByRole("button", { name: "Enemy" }));
    expect(await screen.findByRole("heading", { name: "Enemy" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Forgiveness" }));
    expect(await screen.findByRole("heading", { name: "Forgiveness" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All themes" }));
    expect(await screen.findByRole("button", { name: "Greed" })).toBeInTheDocument();
  });

  it("goes on to the theme that one is only another name for", async () => {
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 6 }} onGo={() => {}} books={books} />);
    await user.type(await screen.findByRole("searchbox", { name: "Find a theme" }), "pard");
    await user.click(screen.getByRole("button", { name: "Pardon" }));
    expect(await screen.findByRole("heading", { name: "Forgiveness" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All themes" }));
    expect(await screen.findByRole("button", { name: "Greed" })).toBeInTheDocument();
  });

  it("shows a theme by subject, goes to its passages, and comes back to the chapter", async () => {
    const onGo = vi.fn();
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 6, verse: 12 }} onGo={onGo} books={books} />);

    await user.click(await screen.findByRole("button", { name: "Matthew 6" }));
    const [named] = await screen.findAllByRole("button", { name: "Forgiveness" });
    await user.click(named as HTMLElement);
    expect(await screen.findByRole("heading", { name: "Forgiveness" })).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "By subject" }));
    expect(screen.getByText("Joseph forgives his brothers")).toBeInTheDocument();
    // The book is named once in a run of its passages.
    const run = screen.getByRole("button", { name: "Matthew 5:7" }).closest(".theme-book");
    expect(run?.textContent).toBe("Matthew 5:7, 6:12, 6:14–15");

    await user.click(screen.getByRole("button", { name: "Matthew 6:14–15" }));
    expect(onGo).toHaveBeenCalledWith({ book: "MAT", chapter: 6, verse: 14, to: 15 });

    await user.click(screen.getByRole("button", { name: "Themes in Matthew 6" }));
    expect(await screen.findByRole("button", { name: "Verse 12" })).toBeInTheDocument();
  });

  it("finds a theme by name, those most looked for first", async () => {
    const user = userEvent.setup();
    render(<ThemesPane place={{ book: "MAT", chapter: 6 }} onGo={() => {}} books={books} />);

    await user.type(await screen.findByRole("searchbox", { name: "Find a theme" }), "forg");
    const found = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(found).toEqual(["Forgiveness", "Forgetting God", "Unforgiving"]);
    expect(screen.queryByRole("button", { name: "Covetousness" })).not.toBeInTheDocument();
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

describe("askedTheme", () => {
  const index: ThemeNames = {
    names: ["Anger", "Care", "Dealing", "Prayer"],
    groups: [{ name: "Feelings", topics: [{ name: "Anxiety", topic: "Care" }] }],
  } as unknown as ThemeNames;

  it("looks for a theme among the words of a question no verse has", () => {
    const anxiety = { called: "Anxiety", topic: "Care" };
    expect(askedTheme(index, "how do I cope with anxiety?", true)).toEqual(anxiety);
    expect(askedTheme(index, "anxiety", false)).toEqual(anxiety);
    expect(askedTheme(index, "how do I cope with anxiety?", false)).toBeNull();
    expect(askedTheme(index, "how do I cope", true)).toBeNull();
  });
});

describe("keyPassages", () => {
  it("takes the best passages, each with what a line says of it", () => {
    const found = keyPassages(forgiveness, 2).map(
      ({ passage, about }) => `${passage.book} ${passage.chapter}:${passage.verse} ${about}`,
    );
    expect(found).toEqual(["MAT 6:14 Of enemies", "GEN 45:5 Joseph forgives his brothers"]);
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
