// Reading the chapter aloud with the system's own voices (the Web Speech API). Nothing leaves
// the device: only voices that speak on the device are used, never the online ones some
// systems list beside them.
//
// One utterance per verse: pausing, going on and skipping then never depend on a voice's own
// pause and resume, which some systems do badly. Pausing stops the verse; going on starts it
// again from its beginning.

import { create } from "zustand";
import { neighbours } from "./navigation";
import { recall, remember } from "./remember";
import { useReader } from "./store";
import { smallCapitals } from "./text";
import type { Location, Verse } from "./types";

/** The speeds offered, as a rate where 1 is the voice's own. */
export const RATES = [0.8, 1, 1.25, 1.5] as const;
export type Rate = (typeof RATES)[number];

/** `1×`, `1.25×`. */
export const rateLabel = (rate: Rate) => `${rate}\u00d7`;

/** A verse as it is spoken. */
export interface Spoken {
  verse: number;
  text: string;
}

/**
 * What is read of a verse: its words, without headings, footnotes or the verse number. The
 * divine name is written in capitals ("LORD"), which some voices would spell out letter by
 * letter, so it is read as a word.
 */
export function spokenText(verse: Verse): string {
  return verse.nodes
    .map((node) => {
      if ("note" in node) return "";
      if ("heading" in node || "break" in node) return " ";
      return node.marks?.includes("divine_name") ? smallCapitals(node.text) : node.text;
    })
    .join("")
    .replace(/\u00b6/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The chapter as a list of verses to read, leaving out any with nothing to say. */
export function readingQueue(verses: readonly Verse[]): Spoken[] {
  return verses
    .map((verse) => ({ verse: verse.number, text: spokenText(verse) }))
    .filter((spoken) => spoken.text !== "");
}

/** Where in `queue` reading starts for verse `verse`: there, or at the next verse read. */
export function startIndex(queue: readonly Spoken[], verse: number): number {
  const at = queue.findIndex((spoken) => spoken.verse >= verse);
  return at === -1 ? 0 : at;
}

/** The parts of a system voice this module looks at. `SpeechSynthesisVoice` has them all. */
export interface VoiceLike {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

/** `en-US` and `en_us` alike, as `en-us`. */
const tag = (lang: string) => lang.replace(/_/g, "-").toLowerCase();
/** The language without its region: `sv` of `sv-SE`. */
const primary = (lang: string) => tag(lang).split("-")[0] ?? "";

// Apple's sound-effect voices: they speak English, but nobody wants a Psalm from them.
const NOVELTY =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox)$/i;

function rank(voice: VoiceLike, locales: readonly string[]): number {
  let score = 0;
  if (voice.default) score += 4;
  if (locales.some((locale) => tag(locale) === tag(voice.lang))) score += 2;
  const id = `${voice.voiceURI} ${voice.name}`.toLowerCase();
  // Apple's Premium and Enhanced voices sound like a person reading; the default one does not.
  if (id.includes("premium")) score += 10;
  else if (id.includes("enhanced")) score += 8;
  if (id.includes("eloquence")) score -= 3;
  return score;
}

/**
 * The voices on this device that speak `language` (`en`, `sv`), best first: the system's
 * default, then one for the reader's own region, then the better-sounding ones. Voices that
 * send the text to a server are left out, and so are Apple's sound-effect voices.
 */
export function voicesFor<V extends VoiceLike>(
  voices: readonly V[],
  language: string,
  locales: readonly string[] = [],
): V[] {
  const wanted = primary(language);
  return voices
    .filter((voice) => voice.localService && primary(voice.lang) === wanted)
    .filter((voice) => !NOVELTY.test(voice.name))
    .map((voice, order) => ({ voice, order, score: rank(voice, locales) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ voice }) => voice);
}

/** The voice to read `language` with: the reader's choice if it still exists, or the best. */
export function chooseVoice<V extends VoiceLike>(
  voices: readonly V[],
  language: string,
  saved: string | undefined,
  locales: readonly string[] = [],
): V | null {
  const candidates = voicesFor(voices, language, locales);
  return candidates.find((voice) => voice.voiceURI === saved) ?? candidates[0] ?? null;
}

/** A language's name in English: `Swedish` for `sv`. */
export function languageName(language: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(language) ?? language;
  } catch {
    return language;
  }
}

/** A voice's own name, without the maker and the language some systems add to it. */
export function voiceName(voice: VoiceLike): string {
  const name = voice.name
    .replace(/^(Microsoft|Google|Apple)\s+/i, "")
    .replace(/\s+-\s+.*$/, "")
    .trim();
  return name === "" ? voice.name : name;
}

/** Where a voice is from, by the region of its language: `United States` for `en-US`. */
export function voiceRegion(voice: VoiceLike): string | null {
  const region = tag(voice.lang).split("-")[1];
  if (region === undefined || !/^[a-z]{2}$/.test(region)) return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(region.toUpperCase()) ?? null;
  } catch {
    return null;
  }
}

// ---------- The voice itself ----------

const engine = () => (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis ?? null;
const Utterance = () =>
  (globalThis as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance })
    .SpeechSynthesisUtterance ?? null;

const locales = (): readonly string[] =>
  typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);

/**
 * `idle`: not reading. `playing`: a verse is being read. `paused`: stopped at a verse, ready to
 * go on. `turning`: on the way to the next chapter. `novoice`: asked to read a language the
 * device has no voice for.
 */
export type SpeechStatus = "idle" | "playing" | "paused" | "turning" | "novoice";

interface Saved {
  rate: Rate;
  /** The voice chosen for each language, by its URI. */
  voices: Record<string, string>;
}

interface SpeechState extends Saved {
  /** This device can read aloud: it has the Web Speech API and at least one voice of its own. */
  available: boolean;
  /** The device's own voices, in every language. */
  deviceVoices: SpeechSynthesisVoice[];
  status: SpeechStatus;
  /** The chapter being read. */
  place: Location | null;
  /** The verse being read, or where reading is paused. */
  verse: number | null;
  /** The language there is no voice for, while `novoice`. */
  missing: string | null;
  /** Why reading stopped by itself, if it did. */
  problem: string | null;
  /**
   * Starts reading the chapter open in the reader, at verse `from` or at its start. Call it
   * straight from a click or key press: on the iPhone speech may only start from one.
   */
  start: (from?: number) => void;
  pause: () => void;
  /** Goes on from the verse reading was paused at, from its beginning. */
  resume: () => void;
  toggle: () => void;
  stop: () => void;
  /** Goes back or on by one verse. On from the last verse turns to the next chapter. */
  step: (by: 1 | -1) => void;
  setRate: (rate: Rate) => void;
  /** Chooses the voice for the language being read. */
  setVoice: (uri: string) => void;
}

function saved(): Saved {
  const stored = recall<Partial<Record<keyof Saved, unknown>>>("speech") ?? {};
  const rate = RATES.find((option) => option === stored.rate) ?? 1;
  const voices: Record<string, string> = {};
  if (typeof stored.voices === "object" && stored.voices !== null) {
    for (const [language, uri] of Object.entries(stored.voices)) {
      if (typeof uri === "string") voices[language] = uri;
    }
  }
  return { rate, voices };
}

/** What is being read: the chapter's verses and how far along them. */
interface Session {
  place: Location;
  queue: Spoken[];
  index: number;
  language: string;
  /** The translation, so switching to another stops the reading. */
  module: string;
}

let session: Session | null = null;
/** Bumped by every new utterance and every stop, so events of an older one are ignored. */
let generation = 0;
/** Held while it speaks: some engines lose an utterance nobody keeps a reference to. */
let speaking: SpeechSynthesisUtterance | null = null;
let unwatch: (() => void) | null = null;

/**
 * Silences the voice. Only when it has something to say: WebKit can lose an utterance spoken
 * straight after a needless cancel.
 */
function hush() {
  const synth = engine();
  if (speaking !== null) {
    speaking.onend = null;
    speaking.onerror = null;
    speaking = null;
  }
  if (synth !== null && (synth.speaking || synth.pending)) synth.cancel();
}

const samePlace = (a: Location | null, b: Location | null) =>
  a !== null && b !== null && a.book === b.book && a.chapter === b.chapter;

/** Reading stops when the reader goes somewhere else themselves, or to another translation. */
function watchReader() {
  unwatch?.();
  unwatch = useReader.subscribe((state) => {
    const { status, place } = useSpeech.getState();
    if (status === "idle") return;
    const elsewhere =
      state.page.kind !== "text" ||
      !samePlace(state.reading.location, place) ||
      (state.library.status === "ready" &&
        session !== null &&
        state.library.info.id !== session.module);
    if (elsewhere) useSpeech.getState().stop();
  });
}

export const useSpeech = create<SpeechState>()((set, get) => {
  const keep = () => {
    const { rate, voices } = get();
    remember("speech", { rate, voices });
  };

  const voiceFor = (language: string) =>
    chooseVoice(get().deviceVoices, language, get().voices[language], locales());

  /** Reads the verse the session is at. */
  const speakCurrent = () => {
    const synth = engine();
    const Speech = Utterance();
    const now = session;
    const entry = now?.queue[now.index];
    if (synth === null || Speech === null || now === null || entry === undefined) return;
    const voice = voiceFor(now.language);
    const mine = ++generation;
    hush();
    if (voice === null) {
      set({ status: "novoice", missing: now.language, verse: null, problem: null });
      return;
    }
    const utterance = new Speech(entry.text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = get().rate;
    utterance.onend = () => {
      if (mine === generation) advance();
    };
    utterance.onerror = (event) => {
      if (mine !== generation) return;
      // Stopped from outside (another app took the sound, or the system refused): wait at the
      // verse, so a press of play goes on from it.
      generation++;
      set({
        status: "paused",
        problem:
          event.error === "interrupted" || event.error === "canceled"
            ? null
            : "Reading stopped. Press play to go on.",
      });
    };
    speaking = utterance;
    set({ status: "playing", place: now.place, verse: entry.verse, missing: null, problem: null });
    synth.speak(utterance);
  };

  const advance = () => {
    const now = session;
    if (now === null) return;
    if (now.index + 1 < now.queue.length) {
      now.index++;
      speakCurrent();
    } else {
      void turn();
    }
  };

  /** On to the next chapter, as the link at the end of a chapter goes. */
  const turn = async () => {
    const { library } = useReader.getState();
    const here = session?.place ?? null;
    const next =
      library.status === "ready" && here !== null ? neighbours(library.books, here).next : null;
    if (next === null || session === null) {
      get().stop();
      return;
    }
    const mine = ++generation;
    hush();
    session = { ...session, place: next, queue: [], index: 0 };
    set({ status: "turning", place: next, verse: null });
    await useReader.getState().goTo(next);
    if (mine !== generation || session === null) return;
    const { reading } = useReader.getState();
    if (reading.status !== "ready" || !samePlace(reading.location, next)) {
      get().stop();
      return;
    }
    session = { ...session, queue: readingQueue(reading.chapter.verses), index: 0 };
    if (session.queue.length === 0) void turn();
    else speakCurrent();
  };

  return {
    ...saved(),
    available: false,
    deviceVoices: [],
    status: "idle",
    place: null,
    verse: null,
    missing: null,
    problem: null,

    start(from) {
      const synth = engine();
      if (synth === null || Utterance() === null) return;
      const { library, reading } = useReader.getState();
      if (library.status !== "ready" || reading.status !== "ready") return;
      readVoices();
      const queue = readingQueue(reading.chapter.verses);
      session = {
        place: reading.location,
        queue,
        index: startIndex(queue, from ?? 1),
        language: library.info.language,
        module: library.info.id,
      };
      set({ place: reading.location });
      watchReader();
      if (queue.length === 0) {
        get().stop();
        return;
      }
      speakCurrent();
    },

    pause() {
      if (get().status !== "playing" && get().status !== "turning") return;
      generation++;
      hush();
      set({ status: "paused" });
    },

    resume() {
      if (get().status !== "paused" || session === null) return;
      // Paused on the way to the next chapter: pick the chapter up where it now stands.
      if (session.queue.length === 0) {
        const { reading } = useReader.getState();
        if (reading.status !== "ready" || !samePlace(reading.location, session.place)) return;
        session.queue = readingQueue(reading.chapter.verses);
        session.index = 0;
      }
      speakCurrent();
    },

    toggle() {
      const { status } = get();
      if (status === "playing" || status === "turning") get().pause();
      else if (status === "paused") get().resume();
      else get().start();
    },

    stop() {
      generation++;
      hush();
      session = null;
      unwatch?.();
      unwatch = null;
      set({ status: "idle", place: null, verse: null, missing: null, problem: null });
    },

    step(by) {
      const { status } = get();
      const now = session;
      if (now === null || (status !== "playing" && status !== "paused")) return;
      const index = now.index + by;
      if (index >= now.queue.length) {
        if (status === "playing") void turn();
        return;
      }
      now.index = Math.max(0, index);
      if (status === "playing") speakCurrent();
      else set({ verse: now.queue[now.index]?.verse ?? null, problem: null });
    },

    setRate(rate) {
      set({ rate });
      keep();
      // A voice cannot change speed halfway through, so the verse starts again.
      if (get().status === "playing") speakCurrent();
    },

    setVoice(uri) {
      const language = session?.language ?? currentLanguage();
      if (language === null) return;
      set((state) => ({ voices: { ...state.voices, [language]: uri } }));
      keep();
      if (get().status === "playing") speakCurrent();
    },
  };
});

/** The language of the translation open in the reader. */
export function currentLanguage(): string | null {
  const { library } = useReader.getState();
  return library.status === "ready" ? library.info.language : null;
}

/** Takes the device's own voices as they are now. */
function readVoices() {
  const synth = engine();
  const voices = (synth?.getVoices() ?? []).filter((voice) => voice.localService);
  const before = useSpeech.getState().deviceVoices;
  const same =
    before.length === voices.length &&
    before.every((voice, index) => voice.voiceURI === voices[index]?.voiceURI);
  if (same && useSpeech.getState().available === voices.length > 0) return;
  useSpeech.setState({
    deviceVoices: voices,
    available: voices.length > 0 && Utterance() !== null,
  });
}

/**
 * Keeps the list of voices up to date. Voices arrive after the page loads, and some systems
 * never say when, so they are looked at again shortly after. Returns a way to stop.
 */
export function watchVoices(): () => void {
  const synth = engine();
  if (synth === null) return () => {};
  readVoices();
  synth.addEventListener?.("voiceschanged", readVoices);
  const timers = [setTimeout(readVoices, 300), setTimeout(readVoices, 1500)];
  return () => {
    synth.removeEventListener?.("voiceschanged", readVoices);
    for (const timer of timers) clearTimeout(timer);
  };
}

/** Starts reading at verse `from` of the open chapter. For the right-click menu. */
export function readAloudFrom(from: number): void {
  useSpeech.getState().start(from);
}

/** For tests: forgets what is being read without touching the voice. */
export function resetSpeech(): void {
  generation++;
  session = null;
  speaking = null;
  unwatch?.();
  unwatch = null;
  useSpeech.setState({
    available: false,
    deviceVoices: [],
    status: "idle",
    place: null,
    verse: null,
    missing: null,
    problem: null,
    rate: 1,
    voices: {},
  });
}
