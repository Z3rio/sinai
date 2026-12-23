import { beforeEach, describe, expect, it, vi } from "vitest";
import { AudioVoice, type Context, type Line, parseWav } from "./audioVoice";
import { FakeAudioContext, wave } from "./fakeAudio";

/** Lets promises that have resolved run their callbacks. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A synthesizer whose answers the test hands out, one line at a time. */
function synthesizer() {
  const asked: string[] = [];
  const waiting = new Map<
    string,
    { resolve: (bytes: ArrayBuffer) => void; reject: (e: unknown) => void }
  >();
  const synthesize = vi.fn(
    (_pack: string, text: string) =>
      new Promise<ArrayBuffer>((resolve, reject) => {
        asked.push(text);
        waiting.set(text, { resolve, reject });
      }),
  );
  /** The sound of `text` is ready: so many seconds of it, or this. */
  const ready = (text: string, sound: number | ArrayBuffer) =>
    waiting.get(text)?.resolve(typeof sound === "number" ? wave(sound) : sound);
  const fail = (text: string, problem: string) => waiting.get(text)?.reject(problem);
  return { synthesize, asked, ready, fail };
}

const line = (text: string): Line => ({
  pack: "phonon-en",
  text,
  voice: "spencer",
  rate: 1,
  pause: 0,
});

let context: FakeAudioContext;

beforeEach(() => {
  context = new FakeAudioContext();
});

const voice = (synthesize: ReturnType<typeof synthesizer>["synthesize"]) =>
  new AudioVoice(synthesize, () => context as unknown as Context);

describe("reading a WAV file", () => {
  it("reads 16-bit and 32-bit float mono sound", () => {
    const sixteen = wave(0.5, 8000);
    new DataView(sixteen).setInt16(44, -16384, true);
    const read = parseWav(sixteen);
    expect(read.sampleRate).toBe(8000);
    expect(read.data).toHaveLength(4000);
    expect(read.data[0]).toBe(-0.5);

    const float = new ArrayBuffer(44 + 8);
    new Uint8Array(float).set(new Uint8Array(wave(0, 24000)).subarray(0, 44));
    const view = new DataView(float);
    view.setUint16(20, 3, true);
    view.setUint16(34, 32, true);
    view.setUint32(40, 8, true);
    view.setFloat32(44, 0.25, true);
    view.setFloat32(48, -1, true);
    expect(Array.from(parseWav(float).data)).toEqual([0.25, -1]);
  });

  it("refuses what is not sound it can play", () => {
    expect(() => parseWav(new TextEncoder().encode("not a wave at all").buffer)).toThrow();
    const stereo = wave(0.1);
    new DataView(stereo).setUint16(22, 2, true);
    expect(() => parseWav(stereo)).toThrow();
  });
});

describe("the natural voice", () => {
  it("wakes the sound from a press", () => {
    const { synthesize } = synthesizer();
    expect(voice(synthesize).wake()).toBe(true);
    expect(context.state).toBe("running");
    expect(new AudioVoice(synthesize, () => null).wake()).toBe(false);
  });

  it("makes the next verse while one plays and starts it on the sample the first ends on", async () => {
    const { synthesize, asked, ready } = synthesizer();
    const audio = voice(synthesize);
    const done = vi.fn();
    audio.say(line("One."), [line("Two.")], { done, failed: vi.fn() });
    expect(asked).toEqual(["One."]);

    ready("One.", 2);
    await settle();
    expect(context.scheduled).toHaveLength(1);
    expect(context.scheduled[0]?.startsAt).toBe(0);
    // While the first plays, the second is asked for and lined up behind it.
    expect(asked).toEqual(["One.", "Two."]);
    ready("Two.", 3);
    await settle();
    const [first, second] = context.scheduled;
    expect(second?.startsAt).toBe(first?.endsAt);

    context.advance(2);
    expect(done).toHaveBeenCalledTimes(1);
    // Reading goes on to the second verse: it is taken over, not made or started again.
    const sources = context.sources.length;
    const doneTwo = vi.fn();
    audio.say(line("Two."), [line("Three.")], { done: doneTwo, failed: vi.fn() });
    expect(context.sources).toHaveLength(sources);
    expect(asked).toEqual(["One.", "Two.", "Three."]);
    ready("Three.", 1);
    await settle();
    expect(context.scheduled.map((source) => source.startsAt)).toEqual([2, 5]);
    context.advance(3);
    expect(doneTwo).toHaveBeenCalledTimes(1);
  });

  it("leaves the quiet a film asks for before the first line and after the last", async () => {
    const { synthesize, ready } = synthesizer();
    const audio = voice(synthesize);
    const done = vi.fn();
    audio.say({ ...line("One."), rest: 0.01 }, [], { done, failed: vi.fn() }, -7);
    ready("One.", 2);
    await settle();
    expect(context.scheduled[0]?.startsAt).toBe(7);
    expect(audio.place()).toEqual({ into: -7, lasts: 2 });
    expect(audio.heard()).toBe(0);
    context.advance(9);
    expect(done).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });

  it("starts a verse as soon as it is made when making it took longer than the last one", async () => {
    const { synthesize, ready } = synthesizer();
    const audio = voice(synthesize);
    audio.say(line("One."), [line("Two.")], { done: vi.fn(), failed: vi.fn() });
    ready("One.", 1);
    await settle();
    context.advance(1.5);
    audio.say(line("Two."), [], { done: vi.fn(), failed: vi.fn() });
    ready("Two.", 1);
    await settle();
    expect(context.scheduled.map((source) => source.startsAt)).toEqual([1.5]);
  });

  it("stops what plays and what is lined up when skipped or hushed", async () => {
    const { synthesize, ready } = synthesizer();
    const audio = voice(synthesize);
    const done = vi.fn();
    audio.say(line("One."), [line("Two.")], { done, failed: vi.fn() });
    ready("One.", 2);
    await settle();
    ready("Two.", 2);
    await settle();
    expect(context.scheduled).toHaveLength(2);

    // Skipping on while the first still plays: it stops, and the second starts now, alone.
    audio.say(line("Two."), [], { done: vi.fn(), failed: vi.fn() });
    await settle();
    expect(context.scheduled).toHaveLength(1);
    expect(context.scheduled[0]?.startsAt).toBe(0);

    audio.hush();
    expect(context.scheduled).toHaveLength(0);
    context.advance(10);
    expect(done).not.toHaveBeenCalled();
  });

  it("says why when a verse cannot be made, and asks again next time", async () => {
    const { synthesize, fail, asked } = synthesizer();
    const audio = voice(synthesize);
    const failed = vi.fn();
    audio.say(line("One."), [], { done: vi.fn(), failed });
    fail("One.", "The voice is broken.");
    await settle();
    expect(failed).toHaveBeenCalledWith("The voice is broken.");

    audio.say(line("One."), [], { done: vi.fn(), failed: vi.fn() });
    expect(asked).toEqual(["One.", "One."]);
  });

  it("makes a verse again at another speed", async () => {
    const { synthesize } = synthesizer();
    const audio = voice(synthesize);
    audio.say(line("One."), [], { done: vi.fn(), failed: vi.fn() });
    audio.say({ ...line("One."), rate: 1.5 }, [], { done: vi.fn(), failed: vi.fn() });
    expect(synthesize).toHaveBeenLastCalledWith("phonon-en", "One.", "spencer", 1.5);
  });

  it("takes a line up again in the quiet before the word it was paused in", async () => {
    const { synthesize, ready } = synthesizer();
    const reader = voice(synthesize);
    reader.wake();
    reader.say(line("One two."), [], { done: vi.fn(), failed: vi.fn() }, 0.5);
    // Two seconds of sound, silent from 0.7 to 0.8.
    const sound = wave(2, 8000);
    const view = new DataView(sound);
    for (let i = 0; i < 16000; i++) {
      view.setInt16(44 + i * 2, i >= 5600 && i < 6400 ? 0 : 8000, true);
    }
    ready("One two.", sound);
    await settle();
    const [source] = context.scheduled;
    expect(source?.offset).toBeGreaterThanOrEqual(0.7);
    expect(source?.offset).toBeLessThan(0.8);
    expect(reader.heard()).toBeCloseTo((source?.offset ?? 0) / 2);
  });

  it("makes several lines ahead, one at a time, with the pause each should have", async () => {
    const { synthesize, asked, ready } = synthesizer();
    const audio = voice(synthesize);
    const after = [{ ...line("Two."), pause: 0.5 }, line("Three.")];
    audio.say(line("One."), after, { done: vi.fn(), failed: vi.fn() });
    ready("One.", 2);
    await settle();
    expect(asked).toEqual(["One.", "Two."]);
    ready("Two.", 1);
    await settle();
    expect(asked).toEqual(["One.", "Two.", "Three."]);
    ready("Three.", 1);
    await settle();
    // Only the next is lined up; the one after waits its turn.
    expect(context.scheduled.map((source) => source.startsAt)).toEqual([0, 2.5]);
    context.advance(1);
    expect(audio.heard()).toBe(0.5);
  });
});
