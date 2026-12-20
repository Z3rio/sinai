import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeSynth, FakeUtterance, voice } from "./fakeSpeech";
import {
  chooseVoice,
  languageName,
  readingQueue,
  resetSpeech,
  spokenText,
  startIndex,
  useSpeech,
  voiceName,
  voiceRegion,
  voicesFor,
  watchVoices,
} from "./speech";
import { initialState, useReader } from "./store";
import type { Book, Chapter, ModuleInfo, Verse } from "./types";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const david = voice("Microsoft David - English (United States)", "en-US");
const hazel = voice("Microsoft Hazel - English (United Kingdom)", "en-GB");
const aria = voice("Microsoft Aria Online (Natural) - English (United States)", "en-US", {
  localService: false,
});
const bengt = voice("Microsoft Bengt - Swedish (Sweden)", "sv-SE");

// ---------- What is read ----------

const verse = (number: number, nodes: Verse["nodes"]): Verse => ({ number, nodes });

describe("what is read", () => {
  it("reads the words and leaves out headings, footnotes and verse numbers", () => {
    const psalm = verse(1, [
      { heading: "title", text: "A Psalm of David." },
      { break: "line", level: 1 },
      { text: "The " },
      { text: "LORD", marks: ["divine_name"] },
      { text: " is my shepherd;" },
      { note: "Or, feedeth me." },
      { break: "line", level: 2 },
      { text: "I shall not want." },
    ]);
    expect(spokenText(psalm)).toBe("The Lord is my shepherd; I shall not want.");
  });

  it("joins words split by a footnote without a space", () => {
    expect(spokenText(verse(1, [{ text: "beginning" }, { note: "a" }, { text: ", and" }]))).toBe(
      "beginning, and",
    );
  });

  it("skips verses with nothing to say and starts at the verse asked for, or the next", () => {
    const queue = readingQueue([
      verse(1, [{ text: "One." }]),
      verse(2, [{ heading: "section", text: "Two" }]),
      verse(3, [{ text: "Three." }]),
    ]);
    expect(queue).toEqual([
      { verse: 1, text: "One." },
      { verse: 3, text: "Three." },
    ]);
    expect(startIndex(queue, 1)).toBe(0);
    expect(startIndex(queue, 2)).toBe(1);
    expect(startIndex(queue, 3)).toBe(1);
    expect(startIndex(queue, 99)).toBe(0);
  });
});

// ---------- Which voice ----------

describe("choosing a voice", () => {
  it("keeps to voices on the device that speak the language", () => {
    const voices = [aria, bengt, david, voice("Zira", "en_US")];
    expect(voicesFor(voices, "en").map((found) => found.voiceURI)).toEqual([
      david.voiceURI,
      "Zira",
    ]);
    expect(voicesFor(voices, "sv")).toEqual([bengt]);
  });

  it("leaves out Apple's sound-effect voices", () => {
    const voices = [voice("Bad News", "en-US"), voice("Samantha", "en-US")];
    expect(voicesFor(voices, "en").map((found) => found.name)).toEqual(["Samantha"]);
  });

  it("puts the system's default first, then the reader's own region", () => {
    const fred = voice("Fred", "en-US");
    const daniel = voice("Daniel", "en-GB");
    expect(voicesFor([fred, daniel], "en", ["sv-SE", "en-GB"])[0]).toBe(daniel);
    const usual = voice("Samantha", "en-US", { default: true });
    expect(voicesFor([fred, daniel, usual], "en", ["en-GB"])[0]).toBe(usual);
  });

  it("keeps the reader's choice while it exists, and has none for a language without voices", () => {
    expect(chooseVoice([david, hazel], "en", hazel.voiceURI)).toBe(hazel);
    expect(chooseVoice([david], "en", hazel.voiceURI)).toBe(david);
    expect(chooseVoice([david, hazel], "en", bengt.voiceURI)).toBe(david);
    expect(chooseVoice([david, aria], "sv", undefined)).toBeNull();
  });

  it("names voices and languages plainly", () => {
    expect(voiceName(david)).toBe("David");
    expect(voiceRegion(hazel)).toBe("United Kingdom");
    expect(voiceRegion(voice("X", "en"))).toBeNull();
    expect(languageName("sv")).toBe("Swedish");
  });
});

// ---------- Reading ----------

const kjv: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};

const books: Book[] = [
  { code: "JHN", name: "John", group: "new_testament", chapters: [1, 2] },
  { code: "ACT", name: "Acts", group: "new_testament", chapters: [1] },
];

const chapters: Record<string, Chapter> = {
  "JHN 1": {
    book: "JHN",
    chapter: 1,
    verses: [
      verse(1, [{ text: "In the beginning was the Word." }]),
      verse(2, [{ text: "The same was in the beginning with God." }]),
      verse(3, [{ text: "All things were made by him." }]),
    ],
  },
  "JHN 2": {
    book: "JHN",
    chapter: 2,
    verses: [verse(1, [{ heading: "section", text: "Cana" }, { text: "And the third day." }])],
  },
};

let synth: FakeSynth;

function openReader(info: ModuleInfo = kjv) {
  useReader.setState({
    ...initialState,
    library: { status: "ready", info, books, modules: [info] },
    page: { kind: "text" },
    reading: { status: "ready", location: { book: "JHN", chapter: 1 }, chapter: chapters["JHN 1"] },
  } as Partial<ReturnType<typeof useReader.getState>>);
}

beforeEach(() => {
  localStorage.clear();
  synth = new FakeSynth([aria, david, hazel]);
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    if (command === "get_chapter") {
      const { book, chapter } = args as { book: string; chapter: number };
      const found = chapters[`${book} ${chapter}`];
      if (found === undefined) throw `No ${book} ${chapter}.`;
      return found;
    }
    if (command === "chapter_notes") {
      return { notes: [], highlights: [], marks: { read: false, favourite: false } };
    }
    return null;
  });
  resetSpeech();
  watchVoices()();
  openReader();
});

afterEach(() => {
  useSpeech.getState().stop();
  vi.unstubAllGlobals();
});

describe("reading aloud", () => {
  it("reads verse by verse from where it was asked to start", () => {
    useSpeech.getState().start(2);
    expect(synth.said).toEqual(["The same was in the beginning with God."]);
    expect(useSpeech.getState()).toMatchObject({ status: "playing", verse: 2 });
    expect(synth.current?.voice).toBe(david);
    expect(synth.current?.lang).toBe("en-US");

    synth.finish();
    expect(synth.said.at(-1)).toBe("All things were made by him.");
    expect(useSpeech.getState().verse).toBe(3);
  });

  it("speaks the first verse at once, inside the press that started it", () => {
    useSpeech.getState().start();
    expect(synth.spoken).toHaveLength(1);
    expect(useSpeech.getState().verse).toBe(1);
  });

  it("pauses and goes on from the start of the same verse", () => {
    useSpeech.getState().start(2);
    useSpeech.getState().pause();
    expect(synth.speaking).toBe(false);
    expect(useSpeech.getState()).toMatchObject({ status: "paused", verse: 2 });

    useSpeech.getState().toggle();
    expect(synth.said).toEqual([
      "The same was in the beginning with God.",
      "The same was in the beginning with God.",
    ]);
    expect(useSpeech.getState().status).toBe("playing");
  });

  it("skips to the next and the previous verse", () => {
    useSpeech.getState().start(1);
    useSpeech.getState().step(1);
    expect(useSpeech.getState().verse).toBe(2);
    useSpeech.getState().step(-1);
    useSpeech.getState().step(-1);
    expect(useSpeech.getState().verse).toBe(1);
    expect(synth.said).toHaveLength(4);
    // The cancelled verses do not move reading on by themselves.
    expect(useSpeech.getState().status).toBe("playing");
  });

  it("carries on into the next chapter", async () => {
    useSpeech.getState().start(3);
    synth.finish();
    expect(useSpeech.getState().status).toBe("turning");
    await vi.waitFor(() => expect(useSpeech.getState().status).toBe("playing"));
    expect(useReader.getState().reading.location).toEqual({ book: "JHN", chapter: 2 });
    expect(useSpeech.getState()).toMatchObject({
      place: { book: "JHN", chapter: 2 },
      verse: 1,
    });
    expect(synth.said.at(-1)).toBe("And the third day.");
  });

  it("stops when the reader goes elsewhere", async () => {
    useSpeech.getState().start();
    await useReader.getState().goTo({ book: "JHN", chapter: 2 });
    expect(useSpeech.getState().status).toBe("idle");
    expect(synth.speaking).toBe(false);
  });

  it("keeps reading when the reader jumps to a verse in the same chapter", async () => {
    useSpeech.getState().start();
    await useReader.getState().goTo({ book: "JHN", chapter: 1, verse: 3 });
    expect(useSpeech.getState().status).toBe("playing");
  });

  it("says so instead of reading a language it has no voice for", () => {
    openReader({ ...kjv, id: "swe1917", language: "sv" });
    useSpeech.getState().start();
    expect(synth.spoken).toHaveLength(0);
    expect(useSpeech.getState()).toMatchObject({ status: "novoice", missing: "sv" });
  });

  it("remembers the speed and the voice, and says the verse again at the new speed", () => {
    useSpeech.getState().start();
    useSpeech.getState().setRate(1.25);
    expect(synth.current?.rate).toBe(1.25);
    useSpeech.getState().setVoice(hazel.voiceURI);
    expect(synth.current?.voice).toBe(hazel);
    expect(synth.said).toHaveLength(3);
    expect(JSON.parse(localStorage.getItem("bible.speech") ?? "{}")).toEqual({
      rate: 1.25,
      voices: { en: hazel.voiceURI },
    });
  });

  it("waits at the verse when the system stops the voice", () => {
    useSpeech.getState().start();
    synth.current?.onerror?.({ error: "audio-busy" });
    expect(useSpeech.getState()).toMatchObject({ status: "paused", verse: 1 });
    expect(useSpeech.getState().problem).not.toBeNull();
  });
});

describe("voices", () => {
  it("is not offered without voices of the device's own, and is once they arrive", () => {
    resetSpeech();
    synth.voices = [aria];
    const stop = watchVoices();
    expect(useSpeech.getState().available).toBe(false);
    synth.change([aria, bengt]);
    expect(useSpeech.getState().available).toBe(true);
    expect(useSpeech.getState().deviceVoices).toEqual([bengt]);
    stop();
  });

  it("is not offered where there is no speech at all", () => {
    resetSpeech();
    vi.stubGlobal("speechSynthesis", undefined);
    watchVoices()();
    expect(useSpeech.getState().available).toBe(false);
  });
});
