import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeSynth, FakeUtterance, voice } from "../fakeSpeech";
import { resetSpeech, useSpeech, watchVoices } from "../speech";
import { initialState, useReader } from "../store";
import type { Book, Chapter, ModuleInfo } from "../types";
import { ChapterText } from "./ChapterText";
import { ReadAloudBar, ReadAloudButton } from "./ReadAloud";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const info: ModuleInfo = {
  id: "swe1917",
  name: "Svenska 1917",
  abbreviation: "SV1917",
  language: "sv",
  license: "Public Domain",
  source: null,
};

const books: Book[] = [{ code: "JHN", name: "Johannes", group: "new_testament", chapters: [1] }];

const chapter: Chapter = {
  book: "JHN",
  chapter: 1,
  verses: [
    { number: 1, nodes: [{ text: "I begynnelsen var Ordet." }] },
    { number: 2, nodes: [{ text: "Han var i begynnelsen hos Gud." }] },
  ],
};

const alva = voice("Alva", "sv-SE");
let synth: FakeSynth;

beforeEach(() => {
  localStorage.clear();
  synth = new FakeSynth([voice("Samantha", "en-US"), alva]);
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  resetSpeech();
  useReader.setState({
    ...initialState,
    library: { status: "ready", info, books, modules: [info] },
    page: { kind: "text" },
    reading: { status: "ready", location: { book: "JHN", chapter: 1 }, chapter },
  });
});

afterEach(() => {
  act(() => useSpeech.getState().stop());
  vi.unstubAllGlobals();
});

describe("ReadAloudButton", () => {
  it("is not there on a system without voices", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    act(() => watchVoices()());
    render(<ReadAloudButton onStart={() => {}} />);
    expect(screen.queryByRole("button", { name: "Read aloud" })).toBeNull();
  });

  it("starts the voice within the click, and stops it on a second", () => {
    act(() => watchVoices()());
    render(<ReadAloudButton onStart={() => useSpeech.getState().start()} />);
    fireEvent.click(screen.getByRole("button", { name: "Read aloud" }));
    // No waiting: on the iPhone a voice only starts inside the press itself.
    expect(synth.said).toEqual(["I begynnelsen var Ordet."]);
    expect(synth.current?.voice).toBe(alva);

    fireEvent.click(screen.getByRole("button", { name: "Stop reading aloud" }));
    expect(useSpeech.getState().status).toBe("idle");
    expect(synth.speaking).toBe(false);
  });
});

describe("ReadAloudBar", () => {
  it("shows the verse being read and moves along with the controls", () => {
    act(() => watchVoices()());
    render(<ReadAloudBar books={books} />);
    act(() => useSpeech.getState().start());
    expect(screen.getByRole("toolbar", { name: "Read aloud" })).toHaveTextContent("Johannes 1:1");

    fireEvent.click(screen.getByRole("button", { name: "Next verse" }));
    expect(screen.getByRole("toolbar")).toHaveTextContent("Johannes 1:2");

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(useSpeech.getState().status).toBe("paused");
    fireEvent.click(screen.getByRole("button", { name: "Go on reading" }));
    expect(synth.said.at(-1)).toBe("Han var i begynnelsen hos Gud.");

    fireEvent.click(screen.getByRole("button", { name: "Speed 1×, and voice" }));
    fireEvent.click(screen.getByRole("button", { name: "1.5×" }));
    expect(synth.current?.rate).toBe(1.5);
    expect(screen.getByRole("button", { name: /Alva/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("says plainly when there is no voice for the language", () => {
    synth.voices = [voice("Samantha", "en-US")];
    act(() => watchVoices()());
    render(<ReadAloudBar books={books} />);
    act(() => useSpeech.getState().start());
    expect(screen.getByRole("status")).toHaveTextContent(
      "There is no Swedish voice on this device.",
    );
    expect(synth.spoken).toHaveLength(0);
  });
});

describe("the verse being read", () => {
  it("is marked on the page, in both layouts", () => {
    const markup = {
      highlights: {},
      selected: null,
      noted: new Map<number, string>(),
      speaking: 2,
      onVerse: () => {},
      onNote: () => {},
    };
    const { container, rerender } = render(
      <ChapterText verses={chapter.verses} layout="verses" markup={markup} />,
    );
    expect(container.querySelector(".verse[data-speaking]")).toHaveAttribute("data-v", "2");
    rerender(<ChapterText verses={chapter.verses} layout="paragraphs" markup={markup} />);
    expect(container.querySelector("span[data-speaking]")).toHaveTextContent(
      "Han var i begynnelsen hos Gud.",
    );
  });
});
