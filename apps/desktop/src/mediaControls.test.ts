import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Commands, type Reading, showControls } from "./mediaControls";

vi.mock("./versePicture", () => ({ coverOf: async (book: string) => `data:${book}` }));

const reading: Reading = {
  book: "GEN",
  title: "Genesis 3",
  translation: "King James Version",
  playing: true,
  lasts: 200,
  at: 0,
};
const commands = { play: vi.fn(), pause: vi.fn(), step: vi.fn() } satisfies Commands;

afterEach(() => {
  showControls(null, commands);
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("the system's media controls", () => {
  let handlers: Partial<Record<MediaSessionAction, (() => void) | null>>;
  let session: { metadata: MediaMetadata | null; playbackState: string; setPositionState: unknown };
  let playing: boolean;

  beforeEach(() => {
    handlers = {};
    playing = false;
    session = { metadata: null, playbackState: "none", setPositionState: vi.fn() };
    const setActionHandler = (action: MediaSessionAction, handler: (() => void) | null) => {
      handlers[action] = handler;
    };
    vi.stubGlobal("navigator", { mediaSession: Object.assign(session, { setActionHandler }) });
    vi.stubGlobal(
      "MediaMetadata",
      class {
        constructor(about: object) {
          Object.assign(this, about);
        }
      },
    );
    vi.stubGlobal(
      "Audio",
      class {
        src = "";
        play = async () => {
          playing = true;
        };
        pause = () => {
          playing = false;
        };
        load = () => {};
        removeAttribute = () => {};
      },
    );
    vi.stubGlobal("URL", { createObjectURL: () => "blob:silence", revokeObjectURL: vi.fn() });
  });

  it("show the chapter, with its book's print, while it is read", async () => {
    showControls(reading, commands);
    // In the press itself: on the iPhone sound may only start from one.
    expect(playing).toBe(true);
    expect(session.playbackState).toBe("playing");
    expect(session.metadata).toMatchObject({ title: "Genesis 3", artist: "King James Version" });
    await vi.waitFor(() => expect(session.metadata?.artwork[0]?.src).toBe("data:GEN"));
    showControls({ ...reading, at: 40 }, commands);
    expect(session.setPositionState).toHaveBeenLastCalledWith({ duration: 200, position: 40 });
    // The print stays where only the verse has changed.
    expect(session.metadata?.artwork).toHaveLength(1);
  });

  it("follow a pause, and are gone when the reading ends", () => {
    showControls(reading, commands);
    showControls({ ...reading, playing: false }, commands);
    expect(playing).toBe(false);
    expect(session.playbackState).toBe("paused");
    showControls(null, commands);
    expect(session).toMatchObject({ metadata: null, playbackState: "none" });
    expect(handlers.play).toBeNull();
  });

  it("answer their buttons", () => {
    showControls(reading, commands);
    handlers.pause?.();
    expect(commands.pause).toHaveBeenCalledOnce();
    handlers.play?.();
    expect(commands.play).toHaveBeenCalledOnce();
    handlers.nexttrack?.();
    handlers.previoustrack?.();
    expect(commands.step.mock.calls).toEqual([[1], [-1]]);
  });
});

it("are the app's own on Android, whose web view has none", async () => {
  const app = { show: vi.fn(), picture: vi.fn(), hide: vi.fn() };
  vi.stubGlobal("SinaiMedia", app);
  showControls(reading, commands);
  expect(app.show).toHaveBeenCalledWith("Genesis 3", "King James Version", true, 200, 0);
  await vi.waitFor(() => expect(app.picture).toHaveBeenCalledWith("data:GEN"));
  const press = (detail: string) =>
    window.dispatchEvent(new CustomEvent("mediacommand", { detail }));
  press("pause");
  press("next");
  expect(commands.pause).toHaveBeenCalledOnce();
  expect(commands.step).toHaveBeenCalledWith(1);
  showControls(null, commands);
  expect(app.hide).toHaveBeenCalledOnce();
  press("play");
  expect(commands.play).not.toHaveBeenCalled();
});
