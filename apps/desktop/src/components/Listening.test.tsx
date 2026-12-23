import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FakeSynth, FakeUtterance, voice } from "../fakeSpeech";
import { loadLines } from "../lines";
import { resetNaturalVoices } from "../naturalVoices";
import { resetSpeech, useSpeech, watchVoices } from "../speech";
import { initialState, useReader } from "../store";
import type { Book, Chapter, ModuleInfo } from "../types";
import { Listening } from "./Listening";
import { ReadAloudBar } from "./ReadAloud";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null) }));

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
  synth = new FakeSynth([voice("Samantha", "en-US")]);
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  resetNaturalVoices();
  resetSpeech();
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
    </>,
  );
  act(() => useSpeech.getState().start());
  return screen.getByRole("dialog", { name: "Listening to Genesis 3" });
};

it("shows the chapter as a script, with who speaks, while it is read", () => {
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
