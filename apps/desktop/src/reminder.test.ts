import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotes } from "./notes";
import { DAYS, keepReminder, reminderTimes, useReminder } from "./reminder";
import { useReader } from "./store";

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
      progress: { read: [], favourites: [], plan: null, byHeart: [], prayers: [], loaded: true },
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
        favourites: [],
        plan: null,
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
      progress: { read: [], favourites: [], plan: null, byHeart: [], prayers: [], loaded: false },
      loadProgress,
    });
    useReminder.setState({ on: true });
    stop = keepReminder();
    expect(set).not.toHaveBeenCalled();
    expect(loadProgress).toHaveBeenCalledTimes(1);
  });
});
