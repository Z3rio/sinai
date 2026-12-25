import { invoke } from "@tauri-apps/api/core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeAudioContext, wave } from "../fakeAudio";
import { FakeSynth, FakeUtterance, voice } from "../fakeSpeech";
import { resetNaturalVoices, useNaturalVoices } from "../naturalVoices";
import { resetSpeech, useSpeech, watchVoices } from "../speech";
import { initialState, useReader } from "../store";
import type { Book, Chapter, DownloadProgress, ModuleInfo, NaturalVoice } from "../types";
import { runCommand } from "../workspace/registry";
import { ChapterText } from "./ChapterText";
import { ReadAloudBar, ReadAloudButton, ReadsAloud } from "./ReadAloud";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  Channel: class {
    onmessage: (message: unknown) => void = () => {};
  },
}));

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
  resetNaturalVoices();
  // Followed on the page: the listening view has its own tests.
  useSpeech.getState().setOnPage(true);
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

  it("opens the chapter to continue with when there is no text to read, as at home", async () => {
    vi.mocked(invoke).mockResolvedValue(chapter);
    useReader.setState({ page: { kind: "home" } });
    act(() => watchVoices()());
    render(
      <>
        <ReadsAloud book="JHN" chapter={1} />
        <ReadAloudButton onStart={() => runCommand("read-aloud")} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Read aloud" }));
    await waitFor(() => expect(synth.said).toEqual(["I begynnelsen var Ordet."]));
    expect(useReader.getState().page).toEqual({ kind: "text" });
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

    fireEvent.click(screen.getByRole("button", { name: "Speed 1×, sleep timer and voice" }));
    fireEvent.click(screen.getByRole("button", { name: "1.5×" }));
    expect(synth.current?.rate).toBe(1.5);
    expect(screen.getByRole("button", { name: /Alva/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("sets a sleep timer from the speed card, and says what it will do", () => {
    act(() => watchVoices()());
    render(<ReadAloudBar books={books} />);
    act(() => useSpeech.getState().start());
    fireEvent.click(screen.getByRole("button", { name: "Speed 1×, sleep timer and voice" }));
    fireEvent.click(screen.getByRole("button", { name: "30m" }));
    expect(useSpeech.getState().sleep).toBe(30);
    expect(screen.getByText("The voice fades out in 30 minutes.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Speed 1×, sleep timer on and voice" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Chapter" }));
    expect(screen.getByText("Reading stops at the end of this chapter.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Off" }));
    expect(useSpeech.getState().sleep).toBeNull();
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

describe("the natural voice download", () => {
  const nst: NaturalVoice = {
    id: "piper-sv-nst",
    language: "sv",
    name: "NST",
    size: 67_144_884,
    installed: false,
    usable: true,
    downloading: false,
  };

  /** The app's side of a download, which the test moves along. */
  function app(packs: NaturalVoice[]) {
    const download: {
      progress?: { onmessage: (step: DownloadProgress) => void };
      finish?: (packs: NaturalVoice[]) => void;
      fail?: (problem: string) => void;
    } = {};
    vi.mocked(invoke).mockImplementation(async (command, args) => {
      if (command === "natural_voices") return packs;
      if (command === "download_voice") {
        download.progress = (args as { progress: NonNullable<typeof download.progress> }).progress;
        return new Promise((resolve, reject) => {
          download.finish = resolve;
          download.fail = reject;
        });
      }
      if (command === "remove_voice") return [nst];
      if (command === "synthesize") return wave(1);
      return null;
    });
    return download;
  }

  async function openSettings() {
    act(() => watchVoices()());
    render(<ReadAloudBar books={books} />);
    act(() => useSpeech.getState().start());
    await act(() => useNaturalVoices.getState().load());
    fireEvent.click(screen.getByRole("button", { name: "Speed 1×, sleep timer and voice" }));
  }

  it("is downloaded when asked, with its size said, its progress shown, and then chosen", async () => {
    const download = app([nst]);
    await openSettings();
    expect(screen.getByRole("region", { name: "Natural voices" })).toHaveTextContent(
      "Natural voices (about 67 MB)",
    );
    expect(invoke).not.toHaveBeenCalledWith("download_voice", expect.anything());

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(invoke).toHaveBeenCalledWith("download_voice", {
      id: "piper-sv-nst",
      progress: expect.anything(),
    });
    act(() => download.progress?.onmessage({ received: 33_572_442, total: 67_144_884 }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");

    await act(async () => download.finish?.([{ ...nst, installed: true }]));
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(useSpeech.getState().voices.sv).toBe("sinai:piper-sv-nst");
    expect(screen.getByRole("button", { name: /Natural voices/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Remove" })));
    expect(invoke).toHaveBeenCalledWith("remove_voice", { id: "piper-sv-nst" });
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
  });

  it("is offered at the first press where the web view has no voice, and reads once it is here", async () => {
    vi.stubGlobal("speechSynthesis", undefined);
    vi.stubGlobal("SpeechSynthesisUtterance", undefined);
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const download = app([nst]);
    await act(() => useNaturalVoices.getState().load());
    render(
      <>
        <ReadAloudButton onStart={() => useSpeech.getState().start()} />
        <ReadAloudBar books={books} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Read aloud" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "There is no Swedish voice on this device yet.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await act(async () => download.finish?.([{ ...nst, installed: true }]));
    expect(useSpeech.getState()).toMatchObject({ status: "playing", verse: 1 });
    expect(invoke).toHaveBeenCalledWith(
      "synthesize",
      expect.objectContaining({ id: "piper-sv-nst", text: "I begynnelsen var Ordet." }),
    );
  });

  it("says that the natural voices read English only, where another voice reads", async () => {
    app([{ ...nst, id: "phonon-en", language: "en" }]);
    await openSettings();
    expect(screen.getByText(/natural voices read in English only/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });

  it("says that only English is read where the web view has no voice and none is to be had", () => {
    vi.stubGlobal("speechSynthesis", undefined);
    resetNaturalVoices([{ ...nst, id: "phonon-en", language: "en" }]);
    render(<ReadAloudBar books={books} />);
    act(() => useSpeech.getState().start());
    expect(screen.getByRole("status")).toHaveTextContent(
      "There is no Swedish voice on this device. Here Sinai reads aloud in English only.",
    );
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });

  it("can be cancelled, and says why a download failed", async () => {
    const download = app([nst]);
    await openSettings();
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(invoke).toHaveBeenCalledWith("cancel_voice_download", { id: "piper-sv-nst" });
    await act(async () => download.fail?.("The download was cancelled."));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await act(async () => download.fail?.("The voice could not be downloaded (offline)."));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The voice could not be downloaded (offline).",
    );
    expect(useSpeech.getState().voices.sv).toBeUndefined();
  });

  it("is not offered where this build of the app cannot speak with it", async () => {
    app([{ ...nst, usable: false }]);
    await openSettings();
    expect(screen.queryByRole("region", { name: "Natural voices" })).toBeNull();
    expect(screen.getByRole("button", { name: /Alva/ })).toHaveAttribute("aria-pressed", "true");
  });
});
