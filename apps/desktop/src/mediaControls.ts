// The chapter being read aloud on the lock screen, and among the media controls of a computer, a
// headset or a keyboard: its name and its book's print, play and pause, and a verse back or on.
//
// A web view shows them only for a page that plays an audio element, and the voices are played with
// Web Audio (`audioVoice.ts`), so an element plays silence for as long as they read. Android's shows
// none at all: there the app does it itself (`src-tauri/android`), and is told through `SinaiMedia`.

import { coverOf } from "./versePicture";

/** What is being read, as the controls show it. */
export interface Reading {
  book: string;
  /** `Genesis 3` */
  title: string;
  translation: string;
  playing: boolean;
  /** About how long the chapter takes, and how far into it the reading is, in seconds. */
  lasts: number;
  at: number;
}

export interface Commands {
  play: () => void;
  pause: () => void;
  step: (by: 1 | -1) => void;
}

/** What the Android app gives the page. It answers with `mediacommand` events. */
interface SinaiMedia {
  show: (title: string, translation: string, playing: boolean, lasts: number, at: number) => void;
  picture: (data: string) => void;
  hide: () => void;
}

const android = () => (globalThis as { SinaiMedia?: SinaiMedia }).SinaiMedia;
const system = () => globalThis.navigator?.mediaSession as MediaSession | undefined;

let shown: Reading | null = null;
let silence: HTMLAudioElement | null = null;

/** Ten seconds of silence: a sound of less than five gets no controls. */
function silent(): string {
  const rate = 8000;
  const size = rate * 10;
  const bytes = new Uint8Array(44 + size).fill(128);
  const view = new DataView(bytes.buffer);
  const text = (at: number, letters: string) => bytes.set(new TextEncoder().encode(letters), at);
  text(0, "RIFF");
  view.setUint32(4, 36 + size, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, size, true);
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}

/** Shows `reading`, or takes the controls away. Call it from the press that starts the reading. */
export function showControls(reading: Reading | null, commands: Commands): void {
  const before = shown;
  shown = reading;
  if (reading === null) {
    if (before !== null) hide();
    return;
  }
  const { book, title, translation, playing, lasts, at } = reading;
  const [app, session] = [android(), system()];
  if (app !== undefined) {
    if (before === null) answer = commands;
    app.show(title, translation, playing, lasts, at);
  } else if (session !== undefined) {
    if (before === null) {
      session.setActionHandler("play", () => {
        commands.play();
        void silence?.play().catch(() => {});
      });
      session.setActionHandler("pause", commands.pause);
      session.setActionHandler("previoustrack", () => commands.step(-1));
      session.setActionHandler("nexttrack", () => commands.step(1));
      silence = new Audio(silent());
      silence.loop = true;
    }
    if (title !== before?.title || translation !== before.translation) {
      session.metadata = new MediaMetadata({ title, artist: translation, album: "Sinai" });
    }
    if (playing !== before?.playing) {
      session.playbackState = playing ? "playing" : "paused";
      if (!playing) silence?.pause();
      // Where it may not play there are no controls, and the chapter is read all the same.
      else void silence?.play().catch(() => {});
    }
    session.setPositionState?.({ duration: lasts, position: Math.min(at, lasts) });
  } else {
    return;
  }
  if (title !== before?.title) void draw(book, title);
}

/** Adds the book's print to the controls once it is drawn. */
async function draw(book: string, title: string) {
  const picture = await coverOf(book).catch(() => null);
  if (picture === null || shown?.title !== title) return;
  android()?.picture(picture);
  const metadata = system()?.metadata;
  if (metadata) metadata.artwork = [{ src: picture, sizes: "512x512", type: "image/png" }];
}

function hide() {
  android()?.hide();
  answer = null;
  if (silence === null) return;
  silence.pause();
  URL.revokeObjectURL(silence.src);
  // An element that still has a sound keeps the controls on the screen.
  silence.removeAttribute("src");
  silence.load();
  silence = null;
  const session = system();
  if (session === undefined) return;
  session.metadata = null;
  session.playbackState = "none";
  for (const action of ["play", "pause", "previoustrack", "nexttrack"] as const) {
    session.setActionHandler(action, null);
  }
}

/** Who answers the buttons of the Android app's own controls. */
let answer: Commands | null = null;
globalThis.addEventListener?.("mediacommand", (event) => {
  const command = (event as CustomEvent<string>).detail;
  if (command === "play" || command === "pause") answer?.[command]();
  else if (command === "previous" || command === "next") answer?.step(command === "next" ? 1 : -1);
});
