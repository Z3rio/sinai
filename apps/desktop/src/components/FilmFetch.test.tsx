import { invoke } from "@tauri-apps/api/core";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FakeSynth, FakeUtterance, voice } from "../fakeSpeech";
import { filmAt, filmsIn } from "../film";
import { drawing, resetKept, useKept } from "../film/kept";
import { useOffered } from "../film/seen";
import { loadLines } from "../lines";
import { resetNaturalVoices } from "../naturalVoices";
import { useSettings } from "../settings";
import { resetSpeech, useSpeech, watchVoices } from "../speech";
import { initialState, useReader } from "../store";
import type { Book, KeptFilm, ModuleInfo } from "../types";
import { FilmFetch } from "./FilmFetch";
import { FilmShelf } from "./FilmShelf";
import { Settings } from "./Settings";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async () => null),
  Channel: class {
    onmessage: (message: unknown) => void = () => {};
  },
}));
vi.mock("@tauri-apps/api/app", () => ({ getVersion: async () => "0.3.28" }));

const info: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};
const books: Book[] = [{ code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 3] }];
const chapterOf = (chapter: number) => ({
  book: "GEN",
  chapter,
  verses: [{ number: 1, nodes: [{ text: "In the beginning." }] }],
});

/** Genesis 3 as the shell lists it: to fetch, and fetched. */
const away: KeptFilm[] = [{ id: "genesis-3", size: 1_900_000, kept: false }];
const here: KeptFilm[] = [{ id: "genesis-3", size: 1_900_000, kept: true }];

/** What the shell was asked, by command. */
const asked = (command: string) =>
  vi.mocked(invoke).mock.calls.filter(([name]) => name === command);

/** The shell, with `fetchFilm` standing in for the fetching itself. */
const shell = (fetchFilm: (args: { id: string; progress: { onmessage: unknown } }) => unknown) =>
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    const { chapter } = (args ?? {}) as { chapter?: number };
    if (command === "get_chapter") return chapterOf(chapter ?? 1);
    if (command === "fetch_film") return fetchFilm(args as never);
    if (command === "remove_films") return away;
    return null;
  });

beforeEach(async () => {
  localStorage.clear();
  vi.stubGlobal("speechSynthesis", new FakeSynth([voice("Samantha", "en-US")]));
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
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
  resetSpeech();
  resetKept();
  useKept.setState({ films: away });
  useOffered.setState(useOffered.getInitialState());
  watchVoices()();
  await loadLines("kjv");
  useReader.setState({
    ...initialState,
    library: { status: "ready", info, books, modules: [info] },
  });
  useSettings.setState({ open: false, page: null });
  shell(() => here);
});

afterEach(() => {
  act(() => useSpeech.getState().stop());
  vi.unstubAllGlobals();
});

const show = () =>
  render(
    <>
      <FilmShelf books={books} watched={[]} />
      <FilmFetch />
    </>,
  );
/** A film's card, by the chapter it is named for: Genesis 37 begins like Genesis 3. */
const card = (name: string) =>
  screen.getByText(name, { selector: ".film-card-name" }).closest("button") as HTMLButtonElement;
const dialog = () => screen.getByRole("dialog", { name: "Fetch the film" });

it("says what a film that is not here weighs, and fetches nothing before the press", async () => {
  show();
  // Every film is offered, the ones to fetch with what there is to fetch.
  expect(card("Genesis 3")).toHaveTextContent("5 min · to fetch: 2 MB");
  expect(card("Genesis 1")).not.toHaveTextContent("MB");
  // Every film there is, each under its cover out of the app, which no one named for it.
  const cards = [...document.querySelectorAll(".film-card")];
  expect(cards).toHaveLength(filmsIn("kjv").length);
  for (const one of cards) {
    expect(one.querySelector("image")?.getAttribute("href"), one.textContent ?? "").toBeTruthy();
  }

  await act(async () => fireEvent.click(card("Genesis 3")));
  expect(dialog()).toHaveTextContent(
    "This film is not on this device yet. Its drawings, about 2 MB, are fetched once from Sinai’s site and kept here.",
  );
  expect(asked("fetch_film")).toEqual([]);
  expect(useSpeech.getState()).toMatchObject({ status: "idle", watching: false });

  fireEvent.click(within(dialog()).getByRole("button", { name: "Not now" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(asked("fetch_film")).toEqual([]);
});

it("says a film is new that was not on Watch at the last look, and keeps that it was looked at", () => {
  const all = filmsIn("kjv").map(({ folder }) => folder);
  // Nothing is new to someone new.
  const { unmount } = show();
  expect(screen.queryByText("New")).toBeNull();
  expect(JSON.parse(localStorage.getItem("bible.films") ?? "null")).toEqual(all);
  unmount();

  // Genesis 3 has come since: it says so beside what there is to fetch, for the whole visit.
  useOffered.setState({ offered: new Set(all.filter((folder) => folder !== "genesis-3")) });
  show();
  expect(within(card("Genesis 3")).getByText("New")).toBeVisible();
  expect(card("Genesis 3")).toHaveTextContent("5 min · to fetch: 2 MB");
  expect(screen.getAllByText("New")).toHaveLength(1);
});

it("shows how far the film has come, and watches it once it is here", async () => {
  let arrive: (films: KeptFilm[]) => void = () => {};
  let step: (progress: { received: number; total: number }) => void = () => {};
  shell(({ progress }) => {
    step = (at) => (progress.onmessage as typeof step)(at);
    return new Promise<KeptFilm[]>((resolve) => {
      arrive = resolve;
    });
  });
  show();
  await act(async () => fireEvent.click(card("Genesis 3")));
  await act(async () =>
    fireEvent.click(within(dialog()).getByRole("button", { name: "Fetch and watch" })),
  );
  expect(asked("fetch_film")).toMatchObject([["fetch_film", { id: "genesis-3" }]]);
  // The shell knows drawings and no films: it is told what each film is made of beyond the app,
  // its own drawings and those out of another film's folder, and never a cover or a whole film
  // that came with the app.
  const told = asked("fetch_film")[0]?.[1] as { films?: Record<string, string[]> } | undefined;
  expect(told?.films?.["genesis-3"]).toContain("genesis-3/01-garden");
  expect(told?.films?.["genesis-3"]).not.toContain("genesis-3/02-serpent");
  expect(told?.films?.["jonah-2"]?.some((art) => art.startsWith("jonah-1/"))).toBe(true);
  expect(told?.films).not.toHaveProperty("genesis-1");
  const bar = within(dialog()).getByRole("progressbar", { name: "Fetching Genesis 3" });
  expect(bar).toHaveAttribute("aria-valuenow", "0");
  act(() => step({ received: 950_000, total: 1_900_000 }));
  expect(bar).toHaveAttribute("aria-valuenow", "50");
  // Not begun before it is all here.
  expect(useSpeech.getState().watching).toBe(false);

  await act(async () => arrive(here));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useSpeech.getState()).toMatchObject({ onPage: false, watching: true });
  expect(useReader.getState().reading).toMatchObject({ location: { book: "GEN", chapter: 3 } });
  expect(card("Genesis 3")).not.toHaveTextContent("MB");
});

it("stops fetching when the question is closed, and begins nothing", async () => {
  shell(() => new Promise(() => {}));
  show();
  await act(async () => fireEvent.click(card("Genesis 3")));
  await act(async () =>
    fireEvent.click(within(dialog()).getByRole("button", { name: "Fetch and watch" })),
  );
  fireEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
  expect(asked("cancel_film_fetch")).toEqual([["cancel_film_fetch", { id: "genesis-3" }]]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useSpeech.getState().watching).toBe(false);
});

it("says plainly when there is no connection, and tries again at a press", async () => {
  const offline = {
    message: "No connection: the film could not be fetched. Try again when this device is online.",
    again: true,
  };
  let online = false;
  shell(() => (online ? here : Promise.reject(offline)));
  show();
  await act(async () => fireEvent.click(card("Genesis 3")));
  await act(async () =>
    fireEvent.click(within(dialog()).getByRole("button", { name: "Fetch and watch" })),
  );
  expect(within(dialog()).getByRole("alert")).toHaveTextContent(offline.message);
  expect(useSpeech.getState().watching).toBe(false);

  online = true;
  await act(async () =>
    fireEvent.click(within(dialog()).getByRole("button", { name: "Try again" })),
  );
  expect(asked("fetch_film")).toHaveLength(2);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useSpeech.getState().watching).toBe(true);
});

it("says that a film drawn anew needs a newer Sinai, with nothing to try again", async () => {
  const newer = {
    message:
      "This film needs a newer Sinai: it has been drawn anew since this version. Update Sinai to watch it.",
    again: false,
  };
  shell(() => Promise.reject(newer));
  show();
  await act(async () => fireEvent.click(card("Genesis 3")));
  await act(async () =>
    fireEvent.click(within(dialog()).getByRole("button", { name: "Fetch and watch" })),
  );
  expect(within(dialog()).getByRole("alert")).toHaveTextContent("needs a newer Sinai");
  expect(within(dialog()).queryByRole("button", { name: /Try again|Fetch/ })).toBeNull();
  fireEvent.click(within(dialog()).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useSpeech.getState().watching).toBe(false);

  // It is not held against the film: pressed again, it is asked about afresh.
  await act(async () => fireEvent.click(card("Genesis 3")));
  expect(within(dialog()).queryByRole("alert")).toBeNull();
  expect(within(dialog()).getByRole("button", { name: "Fetch and watch" })).toBeEnabled();
});

it("watches a film that came with the app without the shell or the network", async () => {
  // No film is listed as fetched, and the shell hands over nothing but the chapter.
  resetKept();
  shell(() => Promise.reject(new Error("nothing is fetched")));
  const fetched = vi.fn(async (_url: string) => ({ blob: async () => new Blob(["drawing"]) }));
  vi.stubGlobal("fetch", fetched);
  show();
  await act(async () => fireEvent.click(card("Genesis 1")));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useSpeech.getState()).toMatchObject({ onPage: false, watching: true });

  // Its drawings are the app's own files.
  const first = filmAt("kjv", { book: "GEN", chapter: 1 });
  if (first === null) throw new Error("Genesis 1 has a film.");
  for (const { art } of first.scenes) await drawing(first, art);
  expect(fetched).toHaveBeenCalledTimes(first.scenes.length);
  expect(fetched.mock.calls.every(([url]) => String(url).includes("genesis-1"))).toBe(true);
  expect(asked("film_drawing")).toEqual([]);
  expect(asked("fetch_film")).toEqual([]);

  // A fetched film's come from the shell, by the film and the drawing's name.
  const third = filmAt("kjv", { book: "GEN", chapter: 3 });
  if (third === null) throw new Error("Genesis 3 has a film.");
  vi.mocked(invoke).mockResolvedValue(new ArrayBuffer(4));
  expect((await drawing(third, "03-woman")).size).toBe(4);
  expect(asked("film_drawing")).toEqual([
    ["film_drawing", { id: "genesis-3", art: "genesis-3/03-woman" }],
  ]);
});

it("keeps one row in the settings for the fetched films, with a way to take them off", async () => {
  useKept.setState({ films: here });
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === "kept_films" ? here : command === "remove_films" ? away : [],
  );
  render(<Settings />);
  await act(async () => useSettings.getState().show("aloud"));
  const row = screen.getByRole("group", { name: "Films on this device" });
  expect(row).toHaveTextContent("1 fetched, about 2 MB.");
  await act(async () => fireEvent.click(within(row).getByRole("button", { name: "Remove" })));
  expect(asked("remove_films")).toHaveLength(1);
  expect(row).toHaveTextContent("None fetched yet.");
  expect(within(row).getByRole("button", { name: "Remove" })).toBeDisabled();
});
