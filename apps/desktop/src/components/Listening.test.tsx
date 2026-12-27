import { invoke } from "@tauri-apps/api/core";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { forgetAbouts, usePlainWords } from "../chapterAbout";
import { FakeAudioContext, wave } from "../fakeAudio";
import { FakeSynth, FakeUtterance, voice } from "../fakeSpeech";
import { GENESIS_3 } from "../film/genesis-3";
import { resetKept, useKept } from "../film/kept";
import { loadLines } from "../lines";
import { resetNaturalVoices } from "../naturalVoices";
import { notesInitialState, useNotes } from "../notes";
import { filmHeld, resetSpeech, useSpeech, watchVoices } from "../speech";
import { initialState, useReader } from "../store";
import type { Book, Chapter, ModuleInfo } from "../types";
import { FilmShelf } from "./FilmShelf";
import { Heard } from "./Heard";
import { Listening } from "./Listening";
import { ReadAloudBar } from "./ReadAloud";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null) }));
// A film's sounds are mixed with more of a sound card than the tests have: its voices go straight
// out here.
vi.mock("../film/desk", () => ({
  Desk: class {
    constructor(
      readonly film: unknown,
      _context: unknown,
      private readonly out: unknown,
    ) {}
    voice() {
      return this.out;
    }
    follow() {}
    rest() {}
  },
}));

const info: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};
const books: Book[] = [{ code: "GEN", name: "Genesis", group: "old_testament", chapters: [3] }];
const chapter: Chapter = {
  book: "GEN",
  chapter: 3,
  verses: [
    {
      number: 9,
      nodes: [
        { text: "And the " },
        { text: "LORD", marks: ["divine_name"] },
        { text: " God called unto Adam, and said unto him, Where art thou?" },
      ],
    },
    { number: 10, nodes: [{ text: "And he said, I heard thy voice in the garden." }] },
  ],
};

let synth: FakeSynth;

beforeEach(async () => {
  localStorage.clear();
  useNotes.setState(notesInitialState);
  synth = new FakeSynth([voice("Samantha", "en-US")]);
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  resetNaturalVoices();
  resetSpeech();
  // The film of Genesis 3 does not come with the app: here it has been fetched.
  resetKept(["genesis-3"]);
  watchVoices()();
  await loadLines("kjv");
  useReader.setState({
    ...initialState,
    library: { status: "ready", info, books, modules: [info] },
    page: { kind: "text" },
    reading: { status: "ready", location: { book: "GEN", chapter: 3 }, chapter },
  });
});

afterEach(() => {
  act(() => useSpeech.getState().stop());
  vi.unstubAllGlobals();
});

const show = () => {
  render(
    <>
      <Listening books={books} />
      <ReadAloudBar books={books} />
      <Heard books={books} />
    </>,
  );
  act(() => useSpeech.getState().start());
  return screen.getByRole("dialog", { name: "Listening to Genesis 3" });
};

it("helps to follow along: what happens, and the verse in today's English, until turned off", async () => {
  forgetAbouts();
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    const { verse } = (args ?? {}) as { verse?: number };
    if (command === "verse_in_translations")
      return [
        { module: "kjv", chapter: 3, verse, text: "And he said", sure: true },
        { module: "bsb", chapter: 3, verse, text: `Verse ${verse} as said today`, sure: true },
      ];
    if (command !== "chapter_guide") return null;
    const step = (verse: number, end: number, text: string) => [
      { break: "paragraph" },
      {
        text: `${verse}`,
        reference: { book: "GEN", chapter: 3, verse, end_chapter: 3, end_verse: end },
      },
      { text },
    ];
    return {
      language: "en",
      name: "Guides",
      source: null,
      nodes: [
        { text: "The point." },
        ...step(1, 9, " God calls the man."),
        ...step(10, 13, " He hides."),
      ],
    };
  });
  const view = show();
  const help = await within(view).findByRole("region", { name: "In plain words" });
  expect(help).toHaveTextContent("God calls the man.");
  expect(await within(help).findByText("Verse 9 as said today")).toBeInTheDocument();
  await act(async () => useSpeech.getState().step(1));
  expect(help).toHaveTextContent("He hides.");
  expect(help).toHaveTextContent("Verse 10 as said today");

  fireEvent.click(screen.getByRole("button", { name: "In plain words" }));
  expect(screen.queryByRole("region", { name: "In plain words" })).toBeNull();
  expect(within(view).getByRole("list", { name: "Who speaks" })).toBeInTheDocument();
  expect(localStorage.getItem("bible.plain-words")).toBe("false");
});

it("shows the chapter as a script, with who speaks, while it is read", () => {
  usePlainWords.getState().setOn(false);
  const view = show();
  const cast = within(view).getByRole("list", { name: "Who speaks" });
  expect(
    within(cast)
      .getAllByRole("listitem")
      .map((one) => one.textContent),
  ).toEqual(["Narrator", "God", "Adam"]);
  expect(view).not.toHaveAttribute("data-by");
  expect(view).toHaveTextContent("And the Lord God called unto Adam");

  // The voice reaches what God says, and the page turns.
  act(() =>
    synth.current?.onboundary?.({
      charIndex: "And the Lord God called unto Adam, and said unto him, ".length,
    }),
  );
  expect(view).toHaveAttribute("data-by", "god");
  expect(within(cast).getByText("God")).toHaveAttribute("data-on");
  act(() => synth.finish());
  expect(view).not.toHaveAttribute("data-by");
  expect(view).toHaveTextContent("Verse 10");
});

it("goes line by line with its buttons and keys, and to a line that is pressed", () => {
  const view = show();
  const at = () => useSpeech.getState().line;
  fireEvent.click(screen.getByRole("button", { name: "The next line" }));
  expect(at()).toBe(1);
  fireEvent.keyDown(view, { key: "ArrowDown" });
  expect(at()).toBe(2);
  fireEvent.keyDown(view, { key: "ArrowUp" });
  expect(at()).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: "I heard thy voice in the garden." }));
  expect(at()).toBe(3);
  fireEvent.keyDown(view, { key: " " });
  expect(useSpeech.getState().status).toBe("paused");
});

it("gives way to the page and comes back, and the choice is kept", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Follow on the page" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useSpeech.getState().status).toBe("playing");
  expect(JSON.parse(localStorage.getItem("bible.speech") ?? "{}")).toMatchObject({ onPage: true });
  fireEvent.click(screen.getByRole("button", { name: "Listening view" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(useSpeech.getState().status).toBe("idle");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("numbers each verse once, and does with a picked verse what the page does", async () => {
  // The notebook answers with what it was told.
  const kept = new Set<number>();
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    const { from, favourite } = (args ?? {}) as { from: number; favourite: boolean };
    if (command === "set_favourite") kept[favourite ? "add" : "delete"](from);
    if (command !== "chapter_notes") return null;
    const marks = { read: false, favourite: false, favourite_verses: [...kept] };
    return { notes: [], highlights: [], marks };
  });
  await useNotes.getState().loadChapter({ book: "GEN", chapter: 3 });
  const view = show();
  const number = (verse: number) =>
    within(view).getByRole("button", { name: `Select verse ${verse}` });
  expect(within(view).getAllByRole("button", { name: /^Select verse/ })).toHaveLength(2);

  fireEvent.click(number(10));
  const bar = screen.getByRole("toolbar", { name: "Verses 10" });
  await act(async () =>
    fireEvent.click(within(bar).getByRole("button", { name: "Add to favourites" })),
  );
  expect(number(10)).toHaveAttribute("data-favourite");
  expect(screen.queryByRole("toolbar", { name: "Verses 10" })).toBeNull();

  // Escape and a press beside a picked verse only let go of it.
  fireEvent.click(number(10));
  fireEvent.keyDown(view, { key: "Escape" });
  expect(useSpeech.getState().status).toBe("playing");
  fireEvent.click(number(10));
  const line = screen.getByRole("button", { name: "I heard thy voice in the garden." });
  fireEvent.pointerDown(line);
  fireEvent.click(line);
  expect(screen.queryByRole("toolbar", { name: "Verses 10" })).toBeNull();
  expect(useSpeech.getState().line).toBe(0);

  await act(async () =>
    fireEvent.click(within(view).getByRole("button", { name: "Verse 9 a favourite" })),
  );
  expect(number(9)).toHaveAttribute("data-favourite");
});

it("has the notes with it, and waits while one is written", async () => {
  const view = show();
  expect(within(view).queryByRole("region", { name: "Notes" })).toBeNull();
  await act(async () =>
    fireEvent.click(within(view).getByRole("button", { name: "Write a note on verse 9" })),
  );
  const notes = within(view).getByRole("region", { name: "Notes" });
  const editor = within(notes).getByRole("textbox");
  expect(useSpeech.getState().status).toBe("paused");
  fireEvent.keyDown(editor, { key: " " });
  expect(useSpeech.getState().status).toBe("paused");

  await act(async () => useNotes.getState().finish());
  expect(view).toHaveFocus();
  fireEvent.click(within(view).getByRole("button", { name: "Notes" }));
  expect(within(view).queryByRole("region", { name: "Notes" })).toBeNull();
});

it("asks once about a chapter heard in full, then says it is marked, and can undo it", async () => {
  /** The chapters marked as read, or as not, in the notebook. */
  const marks = () =>
    vi
      .mocked(invoke)
      .mock.calls.filter(([command]) => command === "set_read")
      .map(([, args]) => (args as { read: boolean }).read);
  const hear = () => {
    act(() => synth.finish());
    act(() => synth.finish());
  };
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockResolvedValue(null);
  show();
  hear();
  const question = screen.getByRole("dialog", { name: "Chapters heard" });
  expect(question).toHaveTextContent("You have listened to all of Genesis 3.");
  expect(useSpeech.getState().status).toBe("paused");

  // Escape is no answer: nothing is marked, reading goes on (here there is no more), and it asks
  // again.
  fireEvent.keyDown(question, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  act(() => useSpeech.getState().start());
  hear();
  expect(marks()).toEqual([]);

  vi.useFakeTimers();
  try {
    fireEvent.click(screen.getByRole("button", { name: "Mark them as read" }));
    expect(marks()).toEqual([true]);
    expect(screen.getByRole("status")).toHaveTextContent("Genesis 3 marked as read");

    // It goes by itself, but not while it has the focus.
    const undo = screen.getByRole("button", { name: "Undo" });
    act(() => undo.focus());
    act(() => void vi.advanceTimersByTime(10_000));
    fireEvent.click(undo);
    expect(marks()).toEqual([true, false]);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    act(() => useSpeech.getState().start());
    hear();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(marks()).toEqual([true, false, true]);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  } finally {
    vi.useRealTimers();
  }
});

it("shows on home which chapters can be watched, and watches one at a press", async () => {
  const shelf = render(<FilmShelf books={books} watched={[]} />);
  // Without a voice that can lead a film there is none to offer.
  expect(shelf.container).toBeEmptyDOMElement();
  const pack = { id: "phonon-en", language: "en", name: "Phonon", size: 1, downloading: false };
  act(() => resetNaturalVoices([{ ...pack, installed: true, usable: true }]));
  // By the chapter it is named for: Genesis 37 begins like Genesis 3.
  const card = screen.getByText("Genesis 3", { selector: ".film-card-name" }).closest("button");
  if (card === null) throw new Error("Genesis 3 has no card.");
  useSpeech.setState({ onPage: true });
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === "get_chapter" ? chapter : null,
  );
  await act(async () => fireEvent.click(card));
  expect(useSpeech.getState()).toMatchObject({ onPage: false, watching: true });
  expect(useReader.getState()).toMatchObject({
    page: { kind: "text" },
    reading: { location: { book: "GEN", chapter: 3 } },
  });

  // One watched to its end says so, and the heading counts it.
  expect(card).not.toHaveTextContent("Watched");
  shelf.rerender(<FilmShelf books={books} watched={[{ book: "GEN", chapter: 3 }]} />);
  expect(card).toHaveTextContent("Watched");
  expect(screen.getByRole("heading", { name: /Chapters to watch/ })).toHaveTextContent(
    /1 of \d+ watched/,
  );
});

it("marks a film watched once it has played from its first line to its last", async () => {
  useReader.setState({
    reading: { status: "ready", location: { book: "GEN", chapter: 3 }, chapter: filmed() },
  });
  const context = new FakeAudioContext();
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        // biome-ignore lint/correctness/noConstructorReturn: hands out the test's own context
        return context;
      }
    },
  );
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === "synthesize" ? wave(1) : null,
  );
  const watched = () =>
    vi
      .mocked(invoke)
      .mock.calls.filter(([command]) => command === "set_watched")
      .map(([, args]) => args);
  const pack = { id: "phonon-en", language: "en", name: "Phonon", size: 1, downloading: false };
  resetNaturalVoices([{ ...pack, installed: true, usable: true }]);
  /** Lets the chapter play to its end: each line is asked for as the one before it is over. */
  const play = async () => {
    useSpeech.getState().start();
    for (let line = 0; line < 200 && useSpeech.getState().status === "playing"; line++) {
      context.advance(20);
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(useSpeech.getState().status).toBe("idle");
  };

  vi.useFakeTimers();
  try {
    // Heard with the page in front, it is a chapter listened to.
    useSpeech.setState({ watching: true, onPage: true, markHeard: false });
    await play();
    expect(watched()).toEqual([]);

    useReader.setState({
      reading: { status: "ready", location: { book: "GEN", chapter: 3 }, chapter: filmed() },
    });
    useSpeech.setState({ onPage: false });
    await play();
    expect(watched()).toEqual([{ book: "GEN", chapter: 3 }]);
  } finally {
    vi.useRealTimers();
  }
});

/** The whole chapter, as the film has its words. */
const filmed = (): Chapter => {
  const words = new Map<number, string>();
  for (const { verse, text } of GENESIS_3.lines) {
    words.set(verse, [words.get(verse), text].filter(Boolean).join(" "));
  }
  return {
    ...chapter,
    verses: [...words].map(([number, text]) => ({ number, nodes: [{ text }] })),
  };
};

it("offers the film of a chapter only with the voices it was made for, beside listening", async () => {
  useReader.setState({
    reading: { status: "ready", location: { book: "GEN", chapter: 3 }, chapter: filmed() },
  });
  const view = show();
  const offer = () => within(view).queryByRole("button", { name: "Watch this chapter" });
  expect(offer()).toBeNull();
  act(() => useSpeech.getState().stop());

  const context = new FakeAudioContext();
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        // biome-ignore lint/correctness/noConstructorReturn: hands out the test's own context
        return context;
      }
    },
  );
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === "synthesize" ? wave(1) : null,
  );
  resetNaturalVoices([
    {
      id: "phonon-en",
      language: "en",
      name: "Phonon",
      size: 1,
      installed: true,
      usable: true,
      downloading: false,
    },
  ]);
  act(() => useSpeech.getState().start());
  const again = screen.getByRole("dialog", { name: "Listening to Genesis 3" });
  const watch = within(again).getByRole("button", { name: "Watch this chapter" });
  // There is nothing to draw with here, as on a very old device: it says so, and reading goes on.
  fireEvent.click(watch);
  expect(useSpeech.getState()).toMatchObject({
    status: "playing",
    watching: false,
    problem: "This device cannot draw the film.",
  });
  expect(within(again).getByRole("button", { name: "Watch this chapter" })).toBeVisible();

  // Paused, the place in the film is known to one put up afresh, as when a phone is turned.
  const { pause, seek } = useSpeech.getState();
  act(pause);
  act(() => seek(4));
  const { film } = useSpeech.getState();
  expect(film && filmHeld(film)).toBe(film?.lines[4]?.at);

  // Taken off this device, the film is still offered, and a press only asks about fetching it.
  act(() => resetKept());
  act(() => useSpeech.getState().setWatching(true));
  expect(again).not.toHaveAttribute("data-film");
  fireEvent.click(within(again).getByRole("button", { name: "Watch this chapter" }));
  expect(useKept.getState().asked).toEqual({ book: "GEN", chapter: 3 });
});
