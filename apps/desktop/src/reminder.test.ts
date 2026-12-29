import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Notice } from "./api";
import { useNotes } from "./notes";
import { DAYS, keepReminder, noticesFor, reminderTimes, useReminder } from "./reminder";
import { useReader } from "./store";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

/** A time on a day of March 2027, the month the clocks change in. */
const at = (day: number, hour: number, minute = 0) =>
  new Date(2027, 2, day, hour, minute).getTime();
const days = (times: number[]) => times.map((time) => new Date(time).getDate());

describe("the times of the reminder", () => {
  it("are the coming fourteen days at the hour, from today while the hour is to come", () => {
    const times = reminderTimes(at(20, 7), "08:00", false);
    expect(times).toHaveLength(DAYS);
    expect(times[0]).toBe(at(20, 8));
    expect(times[13]).toBe(new Date(2027, 3, 2, 8).getTime());
    // By the clock on each day, through the night the clocks change.
    for (const time of times) expect(new Date(time).getHours()).toBe(8);
    expect(days(times).slice(0, 3)).toEqual([20, 21, 22]);
  });

  it("begin tomorrow once the hour has passed", () => {
    const times = reminderTimes(at(20, 8), "08:00", false);
    expect(times).toHaveLength(DAYS);
    expect(times[0]).toBe(at(21, 8));
  });

  it("leave out a day already read", () => {
    const times = reminderTimes(at(20, 7), "21:30", true);
    expect(times).toHaveLength(DAYS);
    expect(times[0]).toBe(at(21, 21, 30));
  });
});

describe("what the phone is told", () => {
  const set = vi.fn();
  const kjv = { id: "kjv" };
  let stop = () => {};

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(at(20, 7));
    set.mockClear();
    Object.assign(globalThis, { SinaiReminder: { allowed: () => true, ask: vi.fn(), set } });
    useReader.setState({
      library: { status: "ready", info: kjv, books: [], modules: [] },
    } as never);
    useNotes.setState({
      progress: {
        read: [],
        watched: [],
        learned: [],
        favourites: [],
        plan: null,
        minutes: null,
        byHeart: [],
        prayers: [],
        loaded: true,
      },
    });
    useReminder.setState({ on: false, at: "08:00" });
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
    Reflect.deleteProperty(globalThis, "SinaiReminder");
  });

  it("is nothing while the reminder is off", () => {
    stop = keepReminder();
    expect(set).toHaveBeenCalledExactlyOnceWith("[]", "kjv");
  });

  it("is the coming days when it is turned on, and today is taken back once it is read", () => {
    stop = keepReminder();
    useReminder.getState().set({ on: true });
    expect(set).toHaveBeenLastCalledWith(
      JSON.stringify(reminderTimes(at(20, 7), "08:00", false)),
      "kjv",
    );

    useNotes.setState({
      progress: {
        read: [{ book: "GEN", chapter: 1, read: at(20, 7) }],
        watched: [],
        learned: [],
        favourites: [],
        plan: null,
        minutes: null,
        byHeart: [],
        prayers: [],
        loaded: true,
      },
    });
    const told = JSON.parse(set.mock.lastCall?.[0] as string) as number[];
    expect(told).toHaveLength(DAYS);
    expect(told[0]).toBe(at(21, 8));
  });

  it("is told once for the same days", () => {
    useReminder.setState({ on: true });
    stop = keepReminder();
    useReminder.getState().look();
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("waits for the chapters read", () => {
    const loadProgress = vi.fn(async () => {});
    useNotes.setState({
      progress: {
        read: [],
        watched: [],
        learned: [],
        favourites: [],
        plan: null,
        minutes: null,
        byHeart: [],
        prayers: [],
        loaded: false,
      },
      loadProgress,
    });
    useReminder.setState({ on: true });
    stop = keepReminder();
    expect(set).not.toHaveBeenCalled();
    expect(loadProgress).toHaveBeenCalledTimes(1);
  });
});

describe("what an iPhone is told", () => {
  const psalms = [{ code: "PSA", name: "Psalms", chapters: [103] }];
  let stop = () => {};
  /** Whether the phone lets Sinai show notices. */
  let leave = true;
  /** Each list of notices the phone was given, in turn. */
  const told = () =>
    vi
      .mocked(invoke)
      .mock.calls.filter(([command]) => command === "set_reminder")
      .map(([, given]) => (given as { notices: Notice[] }).notices);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(at(20, 7));
    leave = true;
    Object.assign(window, { __TAURI_INTERNALS__: {} });
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15",
    );
    vi.mocked(invoke)
      .mockReset()
      .mockImplementation(async (command, given) => {
        if (command === "reminder_allowed" || command === "ask_reminder") return leave;
        if (command !== "verse_in_translations") return undefined;
        const { chapter, verse } = given as { chapter: number; verse: number };
        return [
          { module: "kjv", chapter, verse, text: `Words of verse ${verse}.`, sure: true },
          // One that counts a verse on, and leaves the hundred and twenty-first psalm's second out.
          {
            module: "other",
            chapter,
            verse: verse + 1,
            text: chapter === 121 && verse === 2 ? null : `Other words ${verse}.`,
            sure: true,
          },
        ];
      });
    useReader.setState({
      library: { status: "ready", info: { id: "kjv" }, books: psalms, modules: [] },
    } as never);
    useNotes.setState({
      progress: {
        read: [],
        watched: [],
        learned: [],
        favourites: [],
        plan: null,
        minutes: null,
        byHeart: [],
        prayers: [],
        loaded: true,
      },
    });
    useReminder.setState({ on: false, at: "08:00", allowed: false });
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "__TAURI_INTERNALS__");
  });

  it("is each coming day's verse under its reference, once the phone gives its leave", async () => {
    stop = keepReminder();
    // Off, and not yet allowed: nothing is asked of the reader at the start.
    expect(invoke).not.toHaveBeenCalledWith("ask_reminder");
    useReminder.getState().set({ on: true });
    await vi.waitFor(() => expect(told().at(-1)).toHaveLength(DAYS));
    expect(invoke).toHaveBeenCalledWith("ask_reminder");
    expect(told().at(-1)?.[0]).toEqual({
      at: at(20, 8),
      title: "Psalm 103:12",
      body: "Words of verse 12.",
    });
    expect(useReminder.getState().allowed).toBe(true);
  });

  it("is nothing where the phone does not give its leave", async () => {
    leave = false;
    stop = keepReminder();
    useReminder.getState().set({ on: true });
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith("ask_reminder"));
    await vi.advanceTimersByTimeAsync(0);
    expect(useReminder.getState().allowed).toBe(false);
    expect(told().flat()).toEqual([]);
  });

  it("has a stretch of verses whole, as the translation numbers them, or no notice", async () => {
    // 27 January: Psalm 121:1-2. 20 March: Psalm 103:12.
    const days = [new Date(2027, 0, 27, 8).getTime(), at(20, 8)];
    const [stretch, ...rest] = await noticesFor(days, "kjv", psalms as never);
    expect(stretch).toEqual({
      at: days[0],
      title: "Psalm 121:1\u20132",
      body: "Words of verse 1. Words of verse 2.",
    });
    expect(rest).toHaveLength(1);

    const other = await noticesFor(days, "other", psalms as never);
    expect(other).toEqual([{ at: days[1], title: "Psalm 103:13", body: "Other words 12." }]);
  });
});
