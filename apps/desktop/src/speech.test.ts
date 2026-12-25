import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeAudioContext, wave } from "./fakeAudio";
import { FakeSynth, FakeUtterance, voice } from "./fakeSpeech";
import { forgetLines, loadLines, spokenText } from "./lines";
import { resetNaturalVoices } from "./naturalVoices";
import { notesInitialState, useNotes } from "./notes";
import {
  chooseVoice,
  languageName,
  pickReader,
  resetSpeech,
  useSpeech,
  voiceName,
  voiceRegion,
  voicesFor,
  watchVoices,
  wordsHeard,
} from "./speech";
import { initialState, useReader } from "./store";
import type { Book, Chapter, ModuleInfo, NaturalVoice, Verse } from "./types";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const david = voice("Microsoft David - English (United States)", "en-US");
const hazel = voice("Microsoft Hazel - English (United Kingdom)", "en-GB");
const aria = voice("Microsoft Aria Online (Natural) - English (United States)", "en-US", {
  localService: false,
});
const bengt = voice("Microsoft Bengt - Swedish (Sweden)", "sv-SE");

const verse = (number: number, nodes: Verse["nodes"]): Verse => ({ number, nodes });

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

/** John 4:17, as the King James has it. */
const well = verse(17, [
  { text: "The woman answered and said, I have no husband. Jesus said unto her, " },
  { text: "Thou hast well said, I have no husband:", marks: ["words_of_jesus"] },
]);

let synth: FakeSynth;
/** What the app answers when asked to read a verse with a natural voice. */
let synthesized: (text: string) => Promise<ArrayBuffer>;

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
    if (command === "synthesize") return synthesized((args as { text: string }).text);
    if (command === "chapter_notes") {
      return { notes: [], highlights: [], marks: { read: false, favourite: false } };
    }
    return null;
  });
  synthesized = async () => wave(1);
  resetNaturalVoices();
  resetSpeech();
  watchVoices()();
  useNotes.setState(notesInitialState);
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

  it("goes on from the word it was paused at, once the voice tells where it is", () => {
    useSpeech.getState().start(2);
    synth.current?.onboundary?.({ charIndex: "The same was ".length });
    const words = "The same was in the beginning with God.".split(" ");
    useSpeech.getState().pause();
    expect(wordsHeard(words)).toBe(4);
    useSpeech.getState().resume();
    expect(synth.said.at(-1)).toBe("in the beginning with God.");
    // Its places are counted in what is left of the line.
    synth.current?.onboundary?.({ charIndex: "in the ".length });
    expect(wordsHeard(words)).toBe(6);

    // Moved to a line while paused, it is read from its start.
    useSpeech.getState().pause();
    useSpeech.getState().seek(1);
    useSpeech.getState().resume();
    expect(synth.said.at(-1)).toBe("The same was in the beginning with God.");
  });

  it("begins the verse again where the voice does not tell where it is", () => {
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
      onPage: false,
      watching: false,
    });
  });

  it("waits at the verse when the system stops the voice", () => {
    useSpeech.getState().start();
    synth.current?.onerror?.({ error: "audio-busy" });
    expect(useSpeech.getState()).toMatchObject({ status: "paused", verse: 1 });
    expect(useSpeech.getState().problem).not.toBeNull();
  });
});

describe("the sleep timer", () => {
  const MINUTES = 15 * 60_000;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("stops at the end of the chapter instead of going on", () => {
    useSpeech.getState().start(3);
    useSpeech.getState().setSleep("chapter");
    synth.finish();
    expect(useSpeech.getState()).toMatchObject({ status: "idle", sleep: null });
    expect(useReader.getState().reading.location).toEqual({ book: "JHN", chapter: 1 });
  });

  it("lets the system's voice grow quiet verse by verse, then waits where it fell silent", () => {
    useSpeech.getState().start(1);
    expect(synth.current?.volume).toBe(1);
    useSpeech.getState().setSleep(15);
    expect(useSpeech.getState().sleepAt).toBe(MINUTES);

    // A verse begun a quarter of a minute before the end is said at half strength.
    vi.setSystemTime(MINUTES - 15_000);
    synth.finish();
    expect(synth.current?.volume).toBeCloseTo(0.5);

    // The time is up: nothing more is said, and reading waits at the verse to come.
    vi.setSystemTime(MINUTES);
    synth.finish();
    expect(synth.said).toHaveLength(2);
    expect(useSpeech.getState()).toMatchObject({
      status: "paused",
      verse: 3,
      sleep: null,
      sleepAt: null,
    });

    // Gone on with by hand, it is read in full again.
    useSpeech.getState().resume();
    expect(synth.said.at(-1)).toBe("All things were made by him.");
    expect(synth.current?.volume).toBe(1);
  });

  it("is over once the reader reads on by hand after it ran out", () => {
    useSpeech.getState().start(1);
    useSpeech.getState().setSleep(15);
    vi.setSystemTime(MINUTES + 1000);
    useSpeech.getState().step(1);
    expect(useSpeech.getState()).toMatchObject({ status: "playing", verse: 2, sleep: null });
    expect(synth.current?.volume).toBe(1);
  });

  it("ends with the reading", () => {
    useSpeech.getState().start(1);
    useSpeech.getState().setSleep(30);
    useSpeech.getState().stop();
    expect(useSpeech.getState()).toMatchObject({ sleep: null, sleepAt: null });
  });
});

describe("a chapter heard in full", () => {
  const john1 = { book: "JHN", chapter: 1 };
  /** The chapters marked as read, or as not, in the notebook. */
  const marks = () =>
    vi
      .mocked(invoke)
      .mock.calls.filter(([command]) => command === "set_read")
      .map(([, args]) => args);
  const finish = (verses: number) => {
    for (let verse = 0; verse < verses; verse++) synth.finish();
  };

  beforeEach(() => vi.mocked(invoke).mockClear());

  it("asks the first time and waits, then marks it and goes on", async () => {
    useSpeech.getState().start();
    finish(3);
    expect(useSpeech.getState()).toMatchObject({ status: "paused", asking: true, place: john1 });
    expect(marks()).toEqual([]);

    useSpeech.getState().setMarkHeard(true);
    useSpeech.getState().resume();
    expect(marks()).toEqual([{ ...john1, read: true }]);
    expect(useSpeech.getState()).toMatchObject({ asking: false, marked: john1 });
    await vi.waitFor(() => expect(synth.said.at(-1)).toBe("And the third day."));
    expect(JSON.parse(localStorage.getItem("bible.speech") ?? "{}")).toMatchObject({
      markHeard: true,
    });

    // The next one is marked without a word, here at the end of the book.
    synth.finish();
    expect(marks().at(-1)).toEqual({ book: "JHN", chapter: 2, read: true });
    await vi.waitFor(() => expect(useReader.getState().reading.location.book).toBe("ACT"));
  });

  it("goes on unmarked without an answer, and asks again", async () => {
    useSpeech.getState().start();
    finish(3);
    useSpeech.getState().resume();
    await vi.waitFor(() => expect(useSpeech.getState().status).toBe("playing"));
    synth.finish();
    expect(useSpeech.getState().asking).toBe(true);
    expect(marks()).toEqual([]);
  });

  it("says nothing once the reader has said no", () => {
    useSpeech.getState().setMarkHeard(false);
    useSpeech.getState().start();
    finish(3);
    expect(useSpeech.getState()).toMatchObject({ status: "turning", asking: false, marked: null });
    expect(marks()).toEqual([]);
  });

  it("says nothing of a chapter read already", () => {
    const marked = { read: true, favourite: false, favourite_verses: [] };
    useNotes.setState({
      places: { "JHN 1": { place: "JHN 1", notes: [], highlights: {}, marks: marked } },
    });
    useSpeech.getState().start();
    finish(3);
    expect(useSpeech.getState()).toMatchObject({ status: "turning", asking: false, marked: null });
  });

  it("counts only what was read from the first verse to the last", () => {
    const { setMarkHeard, start, step, pause, resume } = useSpeech.getState();
    setMarkHeard(true);
    // Begun in the middle, and skipped ahead: the last verse, and one before it.
    start(2);
    finish(2);
    expect(useSpeech.getState().marked).toBeNull();
    openReader();
    start();
    step(1);
    finish(2);
    expect(useSpeech.getState().marked).toBeNull();
    openReader();
    start();
    finish(2);
    step(1);
    expect(useSpeech.getState().marked).toBeNull();

    // Paused, and gone back to what was skipped, it is heard in full.
    openReader();
    start();
    synth.finish();
    pause();
    resume();
    step(1);
    step(-1);
    finish(2);
    expect(useSpeech.getState().marked).toEqual(john1);
  });

  it("asks at the last chapter too, and stops there after the answer", async () => {
    const [john] = books;
    openReader();
    useReader.setState({
      library: { status: "ready", info: kjv, books: [{ ...john, chapters: [1] }], modules: [kjv] },
    } as Partial<ReturnType<typeof useReader.getState>>);
    useSpeech.getState().start();
    finish(3);
    expect(useSpeech.getState().asking).toBe(true);
    useSpeech.getState().setMarkHeard(true);
    useSpeech.getState().resume();
    expect(useSpeech.getState()).toMatchObject({ status: "idle", marked: john1 });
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

// ---------- Natural voices ----------

const phonon: NaturalVoice = {
  id: "phonon-en",
  language: "en",
  name: "Phonon",
  size: 65_051_089,
  installed: true,
  usable: true,
  downloading: false,
};

describe("choosing who reads", () => {
  it("reads with a downloaded natural voice unless the reader picked one of the system's", () => {
    expect(pickReader([david], [phonon], "en", undefined)).toEqual({
      kind: "natural",
      voice: phonon,
    });
    expect(pickReader([david], [phonon], "en", "sinai:phonon-en")?.kind).toBe("natural");
    expect(pickReader([david], [phonon], "en", david.voiceURI)).toEqual({
      kind: "system",
      voice: david,
    });
    // A system voice that has since gone from the device is no choice any more.
    expect(pickReader([hazel], [phonon], "en", david.voiceURI)?.kind).toBe("natural");
  });

  it("falls back to the system's voices when no natural voice is ready for the language", () => {
    expect(pickReader([david, bengt], [phonon], "sv", undefined)).toEqual({
      kind: "system",
      voice: bengt,
    });
    const removed = { ...phonon, installed: false };
    expect(pickReader([david], [removed], "en", "sinai:phonon-en")).toEqual({
      kind: "system",
      voice: david,
    });
    const unusable = { ...phonon, usable: false };
    expect(pickReader([david], [unusable], "en", undefined)?.kind).toBe("system");
    expect(pickReader([], [phonon], "sv", undefined)).toBeNull();
  });
});

describe("reading with a natural voice", () => {
  let context: FakeAudioContext;

  beforeEach(() => {
    context = new FakeAudioContext();
    vi.stubGlobal(
      "AudioContext",
      class {
        constructor() {
          // biome-ignore lint/correctness/noConstructorReturn: hands out the test's own context
          return context;
        }
      },
    );
    resetNaturalVoices([phonon]);
  });

  it("reads verse after verse with a breath between them, and marks each as it starts", async () => {
    useSpeech.getState().start(1);
    // Woken inside the press, and the system's voice left alone.
    expect(context.state).toBe("running");
    expect(synth.spoken).toHaveLength(0);
    expect(useSpeech.getState()).toMatchObject({ status: "playing", verse: 1 });
    expect(invoke).toHaveBeenCalledWith("synthesize", {
      id: "phonon-en",
      text: "In the beginning was the Word.",
      voice: "spencer",
      speed: 1,
    });

    await vi.waitFor(() => expect(context.scheduled).toHaveLength(2));
    const [first, second] = context.scheduled;
    expect(second?.startsAt).toBeCloseTo((first?.endsAt ?? 0) + 0.8);

    context.advance(1);
    expect(useSpeech.getState().verse).toBe(2);
    await vi.waitFor(() => expect(context.scheduled).toHaveLength(2));
    context.advance(1.8);
    expect(useSpeech.getState().verse).toBe(3);
  });

  it("is heard on an iPhone set to silent, and goes on when the reader comes back to it", async () => {
    const audioSession = { type: "auto" };
    vi.stubGlobal("navigator", { languages: ["en"], audioSession });
    useSpeech.getState().start(1);
    expect(audioSession.type).toBe("playback");

    context.state = "suspended";
    document.dispatchEvent(new Event("visibilitychange"));
    expect(context.state).toBe("running");

    useSpeech.getState().pause();
    context.state = "suspended";
    document.dispatchEvent(new Event("visibilitychange"));
    expect(context.state).toBe("suspended");
  });

  it("is shown among the system's own controls, which pause it and go on", () => {
    const app = { show: vi.fn(), picture: vi.fn(), hide: vi.fn() };
    vi.stubGlobal("SinaiMedia", app);
    const press = (detail: string) =>
      window.dispatchEvent(new CustomEvent("mediacommand", { detail }));
    useSpeech.getState().start(1);
    expect(app.show).toHaveBeenLastCalledWith(
      "John 1",
      expect.any(String),
      true,
      expect.any(Number),
      0,
    );
    press("pause");
    expect(useSpeech.getState().status).toBe("paused");
    press("next");
    expect(useSpeech.getState().verse).toBe(2);
    press("play");
    expect(useSpeech.getState().status).toBe("playing");
    // One of the system's voices is left as it is, paused too.
    useSpeech.getState().setVoice(david.voiceURI);
    useSpeech.getState().pause();
    expect(app.hide).toHaveBeenCalledOnce();
    expect(app.show.mock.lastCall?.[2]).toBe(true);
  });

  it("asks for the verse again at a new speed, and stops the sound when paused", async () => {
    useSpeech.getState().start(2);
    await vi.waitFor(() => expect(context.scheduled.length).toBeGreaterThan(0));
    useSpeech.getState().setRate(1.5);
    expect(invoke).toHaveBeenCalledWith("synthesize", {
      id: "phonon-en",
      text: "The same was in the beginning with God.",
      voice: "spencer",
      speed: 1.5,
    });
    await vi.waitFor(() => expect(context.scheduled.length).toBeGreaterThan(0));
    useSpeech.getState().pause();
    expect(context.scheduled).toHaveLength(0);
    expect(useSpeech.getState()).toMatchObject({ status: "paused", verse: 2 });
  });

  it("goes on from where in the line it was paused", async () => {
    useSpeech.getState().start(1);
    await vi.waitFor(() => expect(context.scheduled.length).toBeGreaterThan(0));
    context.advance(0.6);
    useSpeech.getState().pause();
    useSpeech.getState().resume();
    await vi.waitFor(() => expect(context.scheduled.length).toBeGreaterThan(0));
    const [again] = context.scheduled;
    expect(again?.offset).toBeGreaterThan(0);
    expect(again?.offset).toBeLessThanOrEqual(0.6);
    context.advance((again?.endsAt ?? 0) - context.currentTime);
    expect(useSpeech.getState().verse).toBe(2);
  });

  it("lets the system's voice go on when the natural voice cannot read", async () => {
    synthesized = () => Promise.reject("The Phonon voice needs a part that is not here.");
    useSpeech.getState().start(1);
    await vi.waitFor(() => expect(synth.said).toEqual(["In the beginning was the Word."]));
    expect(useSpeech.getState()).toMatchObject({ status: "playing", verse: 1, problem: null });
  });

  it("waits at the verse and says why when there is no other voice", async () => {
    synth.voices = [];
    watchVoices()();
    synthesized = () => Promise.reject("The voice is broken.");
    useSpeech.getState().start(1);
    await vi.waitFor(() => expect(useSpeech.getState().status).toBe("paused"));
    expect(useSpeech.getState().problem).toBe("The voice is broken. Press play to try again.");
  });

  it("is available with no voice of the system's own where one is here or to be downloaded", () => {
    resetNaturalVoices();
    synth.voices = [];
    watchVoices()();
    expect(useSpeech.getState().available).toBe(false);
    resetNaturalVoices([{ ...phonon, installed: false }]);
    expect(useSpeech.getState().available).toBe(true);
    resetNaturalVoices([{ ...phonon, usable: false }]);
    expect(useSpeech.getState().available).toBe(false);
  });

  it("keeps to the system's voice the reader picked", () => {
    useSpeech.getState().setVoice(hazel.voiceURI);
    useSpeech.getState().start(1);
    expect(synth.current?.voice).toBe(hazel);
    expect(invoke).not.toHaveBeenCalledWith("synthesize", expect.anything());
  });

  it("gives each who speaks a voice of their own", async () => {
    forgetLines();
    await loadLines("kjv");
    openReader();
    useReader.setState({
      reading: {
        status: "ready",
        location: { book: "JHN", chapter: 4 },
        chapter: { book: "JHN", chapter: 4, verses: [well] },
      },
    });
    useSpeech.getState().start();
    const voices = () =>
      vi
        .mocked(invoke)
        .mock.calls.filter(([command]) => command === "synthesize")
        .map(([, args]) => (args as { voice: string }).voice);
    await vi.waitFor(() => expect(voices()).toEqual(["spencer", "bryony", "spencer", "hugh"]));
    expect(useSpeech.getState().lines.map((line) => line.who?.name)).toEqual([
      undefined,
      "The woman of Samaria",
      undefined,
      "Jesus",
    ]);

    // Tapping a line reads on from it; back goes to where its verse begins.
    useSpeech.getState().seek(3);
    expect(useSpeech.getState()).toMatchObject({ line: 3, verse: 17 });
    useSpeech.getState().step(-1);
    expect(useSpeech.getState()).toMatchObject({ line: 0, verse: 17 });
  });

  it("knows a chapter was heard in full where who speaks came in while it was read", async () => {
    forgetLines();
    useReader.setState({
      reading: {
        status: "ready",
        location: { book: "JHN", chapter: 4 },
        chapter: { book: "JHN", chapter: 4, verses: [well] },
      },
    });
    useSpeech.getState().start();
    expect(useSpeech.getState().lines).toHaveLength(1);
    await vi.waitFor(() => expect(useSpeech.getState().lines).toHaveLength(4));
    await vi.waitFor(() => expect(context.scheduled).toHaveLength(1));
    context.advance(2);
    expect(useSpeech.getState()).toMatchObject({ status: "paused", asking: true });
  });

  it("fades out on the sound's own clock as a sleep timer runs out, and comes back in full", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(0);
    try {
      useSpeech.getState().start(1);
      useSpeech.getState().setSleep(15);
      // Everything goes out through one gain: full until half a minute before the end, then down.
      const [out] = context.gains;
      expect(out?.asked).toEqual([
        [1, 0],
        [1, 870],
        [0, 900],
      ]);

      // The time is up when a line ends: what was lined up is silenced, and reading waits.
      await vi.waitFor(() => expect(context.scheduled).toHaveLength(2));
      vi.setSystemTime(15 * 60_000);
      context.advance(1);
      expect(useSpeech.getState()).toMatchObject({ status: "paused", verse: 2, sleep: null });
      expect(context.scheduled).toHaveLength(0);

      useSpeech.getState().resume();
      expect(out?.asked).toEqual([[1, context.currentTime]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("says a verse in one go with a system's voice, following who speaks as it goes", async () => {
    await loadLines("kjv");
    useSpeech.getState().setVoice(hazel.voiceURI);
    useReader.setState({
      reading: {
        status: "ready",
        location: { book: "JHN", chapter: 4 },
        chapter: { book: "JHN", chapter: 4, verses: [well] },
      },
    });
    useSpeech.getState().start();
    expect(synth.said).toEqual([spokenText(well)]);
    const { lines } = useSpeech.getState();
    const words = (lines[1]?.shown ?? "").split(" ");
    synth.current?.onboundary?.({ charIndex: "The woman answered and said, I have".length - 4 });
    expect(useSpeech.getState().line).toBe(1);
    expect(wordsHeard(words)).toBe(2);
    synth.finish();
    expect(useSpeech.getState().status).not.toBe("playing");
  });
});
