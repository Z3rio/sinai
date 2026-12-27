// Reading the chapter aloud, with the system's own voices (the Web Speech API) or with a natural
// voice the reader has downloaded into Sinai (`naturalVoices.ts`, played by `audioVoice.ts`).
// Nothing leaves the device: only voices that speak on the device are used, never the online
// ones some systems list beside them.
//
// The chapter is a list of lines (`lines.ts`): what the narrator or one speaker says in one verse.
// The natural voices read line by line, each speaker in a voice of their own. A system's voice
// reads a verse in one go, since it pauses too long after everything it says, and tells which word
// it is at.
//
// Pausing, going on and skipping never depend on a voice's own pause and resume, which some
// systems do badly. Pausing stops the line; going on starts it again from its beginning.

import { create } from "zustand";
import { synthesize } from "./api";
import { AudioVoice, type Context, FADE } from "./audioVoice";
import { type Film, filmAt, filmFor } from "./film";
import { Desk } from "./film/desk";
import { onDevice, useKept } from "./film/kept";
import { type Line, linesOf, loadLines, NARRATOR, wordsBegun } from "./lines";
import { showControls } from "./mediaControls";
import { installedFor, NATURAL, useNaturalVoices } from "./naturalVoices";
import { chapterBook, neighbours } from "./navigation";
import { isRead, useNotes } from "./notes";
import { recall, remember } from "./remember";
import { useReader } from "./store";
import type { Location, NaturalVoice } from "./types";

/** The speeds offered, as a rate where 1 is the voice's own. */
export const RATES = [0.8, 1, 1.25, 1.5] as const;
export type Rate = (typeof RATES)[number];

/** `1×`, `1.25×`. */
export const rateLabel = (rate: Rate) => `${rate}\u00d7`;

/** When a sleep timer stops the reading: at the end of the chapter, or after so many minutes. */
export const SLEEPS = ["chapter", 15, 30, 60] as const;
export type Sleep = (typeof SLEEPS)[number];

/** Where in `queue` reading starts for verse `verse`: there, or at the next verse read. */
export function startIndex(queue: readonly Line[], verse: number): number {
  const at = queue.findIndex((line) => line.verse >= verse);
  return at === -1 ? 0 : at;
}

/** The pause before line `index`, in seconds: a breath within a sentence, longer between verses. */
function pauseBefore(queue: readonly Line[], index: number): number {
  const [before, line] = [queue[index - 1], queue[index]];
  if (before === undefined || line === undefined) return 0;
  if (/^\p{Ll}/u.test(line.text)) return 0.3;
  return before.verse === line.verse ? 0.5 : 0.8;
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

/** Who reads: a natural voice of Sinai's own, or one of the system's. */
export type Reader<V extends VoiceLike = VoiceLike> =
  { kind: "natural"; voice: NaturalVoice } | { kind: "system"; voice: V };

/**
 * Who reads `language`. A natural voice on the device reads unless the reader has picked one
 * of the system's voices; with no natural voice, the system's voices read as before.
 */
export function pickReader<V extends VoiceLike>(
  voices: readonly V[],
  packs: readonly NaturalVoice[],
  language: string,
  saved: string | undefined,
  locales: readonly string[] = [],
): Reader<V> | null {
  const natural = installedFor(packs, language);
  const pickedNatural = saved?.startsWith(NATURAL) ?? false;
  const system = chooseVoice(voices, language, pickedNatural ? undefined : saved, locales);
  const systemPicked = system !== null && saved === system.voiceURI;
  if (natural !== null && !systemPicked) {
    return { kind: "natural", voice: natural };
  }
  return system === null ? null : { kind: "system", voice: system };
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

const makeContext = (): Context | null => {
  const Audio = (globalThis as { AudioContext?: new () => AudioContext }).AudioContext;
  // An iPhone set to silent mutes a page's sound unless the page says it plays something to listen to.
  const { audioSession } = navigator as { audioSession?: { type: string } };
  if (audioSession !== undefined) audioSession.type = "playback";
  return Audio === undefined ? null : new Audio();
};

let natural: AudioVoice | null = null;
/** The sounds of the film being watched, and the room its voices are in. */
let desk: Desk | null = null;
/** The player for natural voices, made on first use. */
const audio = () => {
  natural ??= new AudioVoice(synthesize, makeContext);
  return natural;
};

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
  /** The reader follows along on the page, rather than in the listening view. */
  onPage: boolean;
  /** Chapters heard in full are marked as read. Undefined until the reader has been asked. */
  markHeard: boolean | undefined;
  /** A chapter there is a film of is watched, not only listened to. */
  watching: boolean;
}

interface SpeechState extends Saved {
  /**
   * This device can read aloud: it has the Web Speech API and at least one voice of its own,
   * or there are natural voices, here or to be downloaded.
   */
  available: boolean;
  /** The device's own voices, in every language. */
  deviceVoices: SpeechSynthesisVoice[];
  status: SpeechStatus;
  /** The chapter being read. */
  place: Location | null;
  /** The verse being read, or where reading is paused. */
  verse: number | null;
  /** The chapter as it is read, and which line of it is being read. */
  lines: readonly Line[];
  line: number;
  /** The film of the chapter being read, if there is one for the voice that reads it. */
  film: Film | null;
  /** The language there is no voice for, while `novoice`. */
  missing: string | null;
  /** Why reading stopped by itself, if it did. */
  problem: string | null;
  /** Paused at the end of a chapter, to ask whether chapters heard are marked as read. */
  asking: boolean;
  /** The chapter just marked as read by itself, while the reader is told so. */
  marked: Location | null;
  /** The sleep timer, while one is set. It is not kept: it ends with the reading. */
  sleep: Sleep | null;
  /** When a timer of minutes runs out, in milliseconds since 1970. */
  sleepAt: number | null;
  /**
   * Starts reading the chapter open in the reader, at verse `from` or at its start. Call it
   * straight from a click or key press: on the iPhone speech may only start from one.
   */
  start: (from?: number) => void;
  pause: () => void;
  /** Goes on from the line reading was paused at, or to the next chapter from the question there. */
  resume: () => void;
  toggle: () => void;
  stop: () => void;
  /** Goes back or on by one verse. On from the last verse turns to the next chapter. */
  step: (by: 1 | -1) => void;
  /** Goes to a line of the chapter being read, and reads on from it. */
  seek: (line: number) => void;
  setRate: (rate: Rate) => void;
  /** Chooses the voice for the language being read. */
  setVoice: (uri: string) => void;
  /** Follows along on the page, or in the listening view. */
  setOnPage: (onPage: boolean) => void;
  setMarkHeard: (markHeard: boolean) => void;
  /** Watches the films there are, or only listens. */
  setWatching: (watching: boolean) => void;
  /** Sets the sleep timer, from now; null takes it away. */
  setSleep: (sleep: Sleep | null) => void;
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
  const markHeard = typeof stored.markHeard === "boolean" ? stored.markHeard : undefined;
  const { onPage, watching } = stored;
  return { rate, voices, onPage: onPage === true, markHeard, watching: watching === true };
}

/** What is being read: the chapter's lines and how far along them. */
interface Session {
  place: Location;
  queue: Line[];
  index: number;
  /** How many lines have been heard, from the first of the chapter on without a gap. */
  heard: number;
  language: string;
  /** The translation, so switching to another stops the reading. */
  module: string;
  /** The natural voice failed, so the system's voice reads the rest. */
  systemOnly: boolean;
  /** A natural voice reads it now, and not one of the system's. */
  natural: boolean;
}

let session: Session | null = null;
/** Bumped by every new utterance and every stop, so events of an older one are ignored. */
let generation = 0;
/** Held while it speaks: some engines lose an utterance nobody keeps a reference to. */
let speaking: SpeechSynthesisUtterance | null = null;
/** Where the system's voice is in its line, in letters, once it has told; and when it began. */
let spokenTo: number | null = null;
let spokenSince = 0;
/**
 * How much of its line was heard when reading was paused, from 0 to 1, and in words. Below 0: the
 * seconds of a film before its first word.
 */
const UNHEARD = { part: 0, words: 0 };
let held = UNHEARD;
let unwatch: (() => void) | null = null;

/** Silences every voice. */
function hush() {
  hushSystem();
  natural?.hush();
}

/**
 * Silences the system's voice. Only when it has something to say: WebKit can lose an utterance
 * spoken straight after a needless cancel.
 */
function hushSystem() {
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

/** Remembers how far into its line the voice is, for `speakCurrent` to go on from there. */
function hold() {
  const line = session?.queue[session.index];
  if (line === undefined || useSpeech.getState().status !== "playing") return;
  // A voice of the system's that does not tell where it is can only begin the line again.
  if (speaking !== null && spokenTo === null) return;
  // Paused before the first word of a film, what is left of the time before it is kept.
  const lead = session?.index === 0 ? Math.min(0, natural?.place()?.into ?? 0) : 0;
  held = {
    part: speaking === null ? lead || (natural?.heard() ?? 0) : (spokenTo ?? 0) / line.text.length,
    words: wordsHeard(line.shown.split(" ")),
  };
}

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

/** How many lines are made ahead of the one being read. */
const AHEAD = 4;
/** Letters a second, near enough, at a voice's own pace. */
const PACE = 14.5;

export const useSpeech = create<SpeechState>()((set, get) => {
  const keep = () => {
    const { rate, voices, onPage, markHeard, watching } = get();
    remember("speech", { rate, voices, onPage, markHeard, watching });
  };

  const readerFor = (language: string, systemOnly = false) =>
    pickReader(
      get().deviceVoices,
      systemOnly ? [] : useNaturalVoices.getState().packs,
      language,
      get().voices[language],
      locales(),
    );

  /** The session's chapter as lines, with who says each where that is known. */
  const queueOf = (now: Pick<Session, "place" | "module">) => {
    const { reading } = useReader.getState();
    if (reading.status !== "ready") return [];
    return linesOf(reading.chapter.verses, now.module, now.place);
  };

  /** The film of the session's chapter, if there is one: only the natural voices can lead it. */
  const filmHere = (now: Session): Film | null =>
    readerFor(now.language, now.systemOnly)?.kind === "natural"
      ? filmFor(now.module, now.place, now.queue)
      : null;

  /** That film, if it is being watched: one that is not on this device yet is only heard. */
  const watched = (now: Session) => {
    const film = get().watching && !get().onPage ? filmHere(now) : null;
    return film !== null && onDevice(film) ? film : null;
  };

  /** From the beginning of the chapter a film has a while to itself before the first word. */
  const opening = (now: Session) => {
    const lead = now.index === 0 ? watched(now)?.lines[0]?.at : undefined;
    return lead === undefined ? UNHEARD : { part: -lead / get().rate, words: 0 };
  };

  /** Seconds until a sleep timer of minutes runs out; null without one. */
  const sleepLeft = () => {
    const { sleepAt } = get();
    return sleepAt === null ? null : (sleepAt - Date.now()) / 1000;
  };
  const slept = () => (sleepLeft() ?? 1) <= 0;

  /** The sleep timer has run out and the voice has faded: reading waits at the line to come. */
  const rest = () => {
    const entry = session?.queue[session.index];
    generation++;
    hush();
    held = UNHEARD;
    set({
      status: "paused",
      sleep: null,
      sleepAt: null,
      ...(entry === undefined ? {} : { verse: entry.verse, line: session?.index ?? 0 }),
    });
  };

  /** Reads on by itself, as long as the sleep timer lets it. */
  const readOnward = () => (slept() ? rest() : speakCurrent());

  /** After a chapter: on to the next, unless the sleep timer ends the reading here. */
  const onward = () => {
    if (get().sleep === "chapter" || slept()) get().stop();
    else void turn();
  };

  /** Reads the line the session is at, from where it was held if it was. */
  const speakCurrent = () => {
    // Read on by hand after the sleep timer ran out: the reader is awake, and it is over.
    if (slept()) set({ sleep: null, sleepAt: null });
    const { part } = held;
    held = UNHEARD;
    const now = session;
    const entry = now?.queue[now.index];
    if (now === null || entry === undefined) return;
    const reader = readerFor(now.language, now.systemOnly);
    const mine = ++generation;
    now.natural = reader?.kind === "natural";
    if (reader === null) {
      hush();
      set({ status: "novoice", missing: now.language, verse: null, problem: null });
      return;
    }
    if (reader.kind === "natural") {
      hushSystem();
      const { rate } = get();
      const film = watched(now);
      const [line, ...after] = now.queue
        .slice(now.index, now.index + 1 + AHEAD)
        .map(({ text, who }, ahead) => {
          const at = now.index + ahead;
          const [said, last] = [film?.lines[at], film?.lines[at - 1]];
          const pause =
            said !== undefined && last !== undefined
              ? said.at - last.at - last.dur
              : pauseBefore(now.queue, at);
          return {
            pack: reader.voice.id,
            text,
            voice: who?.voice ?? NARRATOR,
            rate,
            pause: pause / rate,
            rest: film !== null && at === now.queue.length - 1 ? film.after / rate : 0,
          };
        });
      if (line === undefined) return;
      set({
        status: "playing",
        place: now.place,
        verse: entry.verse,
        lines: now.queue,
        line: now.index,
        film: filmHere(now),
        missing: null,
        problem: null,
      });
      const heard = {
        done: () => {
          if (mine === generation) advance(now.index + 1);
        },
        failed: (problem: string) => {
          if (mine !== generation) return;
          // The system's voice takes over, if there is one; otherwise wait at the verse.
          if (readerFor(now.language, true) !== null) {
            now.systemOnly = true;
            speakCurrent();
            return;
          }
          generation++;
          set({ status: "paused", problem: `${problem} Press play to try again.` });
        },
      };
      audio().through =
        film === null
          ? null
          : (text, context, out) => {
              if (desk?.film !== film) desk = new Desk(film, context as AudioContext, out);
              return desk.voice(text);
            };
      audio().fade(sleepLeft());
      audio().say(line, after, heard, part);
      return;
    }
    const synth = engine();
    const Speech = Utterance();
    if (synth === null || Speech === null) return;
    natural?.hush();
    hushSystem();
    const voice = reader.voice;
    // The rest of the verse in one go. `starts` is where each of its lines begins in it, which for
    // one taken up again is before its beginning.
    const skipped = Math.round(part * entry.text.length);
    const first = now.index;
    let end = first;
    let text = "";
    const starts: number[] = [];
    for (; now.queue[end]?.verse === entry.verse; end++) {
      if (text !== "") text += " ";
      starts.push(end === first ? -skipped : text.length);
      text += now.queue[end]?.text.slice(end === first ? skipped : 0) ?? "";
    }
    const utterance = new Speech(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = get().rate;
    // A system's voice cannot fade while it speaks: each verse of the last ones is quieter.
    utterance.volume = Math.min(1, Math.max(0, (sleepLeft() ?? FADE) / FADE));
    spokenTo = null;
    spokenSince = performance.now();
    utterance.onboundary = (event) => {
      if (mine !== generation) return;
      const at = starts.filter((start) => start <= event.charIndex).length - 1;
      spokenTo = event.charIndex - (starts[at] ?? 0);
      if (first + at === now.index) return;
      readOn(now, first + at);
      set({ line: now.index });
    };
    utterance.onend = () => {
      if (mine !== generation) return;
      advance(end);
    };
    utterance.onerror = (event) => {
      if (mine !== generation) return;
      // Stopped from outside (another app took the sound, or the system refused): wait there, so
      // a press of play goes on from it.
      generation++;
      hold();
      set({
        status: "paused",
        problem:
          event.error === "interrupted" || event.error === "canceled"
            ? null
            : "Reading stopped. Press play to go on.",
      });
    };
    speaking = utterance;
    set({
      status: "playing",
      place: now.place,
      verse: entry.verse,
      lines: now.queue,
      line: now.index,
      film: null,
      missing: null,
      problem: null,
    });
    synth.speak(utterance);
  };

  /** The voice has read on to line `to`. What it read is heard, if everything before it was. */
  const readOn = (now: Session, to: number) => {
    if (now.index <= now.heard) now.heard = Math.max(now.heard, to);
    now.index = to;
  };

  const advance = (to: number) => {
    const now = session;
    if (now === null) return;
    readOn(now, to);
    if (to < now.queue.length) {
      readOnward();
      return;
    }
    const { markHeard } = get();
    // A film seen from its first line to its last is watched, whatever is done with chapters heard.
    if (now.heard === now.queue.length && watched(now) !== null)
      void useNotes.getState().setWatched(now.place);
    if (markHeard !== false && now.heard === now.queue.length && !isRead(now.place)) {
      if (markHeard === undefined) {
        get().pause();
        set({ asking: true });
        return;
      }
      markRead(now.place);
    }
    onward();
  };

  const markRead = (place: Location) => {
    void useNotes.getState().setRead(place, true);
    set({ marked: place });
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
    session = { ...session, place: next, queue: [], index: 0, heard: 0 };
    set({ status: "turning", place: next, verse: null });
    await useReader.getState().goTo(next);
    if (mine !== generation || session === null) return;
    const { reading } = useReader.getState();
    if (reading.status !== "ready" || !samePlace(reading.location, next)) {
      get().stop();
      return;
    }
    session = { ...session, queue: queueOf(session), index: 0 };
    held = opening(session);
    if (session.queue.length === 0) void turn();
    else readOnward();
  };

  return {
    ...saved(),
    available: false,
    deviceVoices: [],
    status: "idle",
    place: null,
    verse: null,
    lines: [],
    line: 0,
    film: null,
    missing: null,
    problem: null,
    asking: false,
    marked: null,
    sleep: null,
    sleepAt: null,

    start(from) {
      const { library, reading } = useReader.getState();
      if (library.status !== "ready" || reading.status !== "ready") return;
      readVoices();
      const language = library.info.language;
      const reader = readerFor(language);
      // Woken inside the press that started reading: on the iPhone sound may only start so. With no
      // voice yet too, as the natural ones may be on their way.
      if (reader?.kind !== "system") audio().wake();
      const about = { place: reading.location, module: library.info.id };
      const queue = queueOf(about);
      const index = startIndex(queue, from ?? 1);
      const started: Session = {
        ...about,
        queue,
        index,
        // What stands before the first verse need not be heard.
        heard: index === startIndex(queue, 1) ? index : 0,
        language,
        systemOnly: false,
        natural: false,
      };
      session = started;
      held = opening(started);
      set({ place: reading.location });
      // Who speaks is normally here already (`useReadAloud`). If not, the verse begun is read to
      // its end as it stands, and the cast comes in after it.
      void loadLines(about.module).then((came) => {
        if (!came || session !== started || started.place !== about.place) return;
        const { verse } = get();
        const inFull = started.index <= started.heard;
        started.queue = queueOf(started);
        started.index = started.queue.filter((line) => line.verse <= (verse ?? 0)).length - 1;
        started.heard = inFull ? started.index : 0;
        set({ lines: started.queue, line: started.index, film: filmHere(started) });
      });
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
      hold();
      hush();
      set({ status: "paused" });
    },

    resume() {
      if (get().status !== "paused" || session === null) return;
      if (readerFor(session.language, session.systemOnly)?.kind === "natural") audio().wake();
      if (get().asking) {
        set({ asking: false });
        if (get().markHeard) markRead(session.place);
        onward();
        return;
      }
      // Paused on the way to the next chapter: pick the chapter up where it now stands.
      if (session.queue.length === 0) {
        const { reading } = useReader.getState();
        if (reading.status !== "ready" || !samePlace(reading.location, session.place)) return;
        session.queue = queueOf(session);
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
      set({
        status: "idle",
        place: null,
        verse: null,
        lines: [],
        line: 0,
        film: null,
        missing: null,
        problem: null,
        asking: false,
        sleep: null,
        sleepAt: null,
      });
    },

    step(by) {
      const { status } = get();
      const now = session;
      if (now === null || (status !== "playing" && status !== "paused")) return;
      const { queue, index } = now;
      const verse = queue[index]?.verse ?? 1;
      if (by === 1) {
        const next = queue.findIndex((line, at) => at > index && line.verse !== verse);
        if (next !== -1) get().seek(next);
        else if (status === "playing") void turn();
        return;
      }
      // Back to where this verse begins, or if it has only begun, to where the one before does.
      const start = queue.findIndex((line) => line.verse === verse);
      const before = queue[start - 1]?.verse;
      if (index > start || before === undefined) get().seek(Math.max(0, start));
      else get().seek(queue.findIndex((line) => line.verse === before));
    },

    seek(line) {
      const { status } = get();
      const now = session;
      const entry = now?.queue[line];
      if (now === null || entry === undefined) return;
      if (status !== "playing" && status !== "paused") return;
      now.index = line;
      held = UNHEARD;
      if (status === "playing") speakCurrent();
      else set({ verse: entry.verse, line, problem: null });
    },

    setRate(rate) {
      hold();
      set({ rate });
      keep();
      if (get().status === "playing") speakCurrent();
    },

    setVoice(uri) {
      const language = session?.language ?? currentLanguage();
      if (language === null) return;
      const reads = () => {
        const reader = readerFor(language, session?.systemOnly);
        return reader?.kind === "system" ? reader.voice.voiceURI : reader?.voice.id;
      };
      const before = reads();
      set((state) => ({ voices: { ...state.voices, [language]: uri } }));
      keep();
      if (session !== null) session.systemOnly = false;
      if (get().status === "playing" && reads() !== before) speakCurrent();
    },

    setOnPage(onPage) {
      set({ onPage });
      keep();
    },

    setMarkHeard(markHeard) {
      set({ markHeard });
      keep();
    },

    setWatching(watching) {
      const { status } = get();
      hold();
      set({ watching });
      keep();
      if (session === null || status !== "playing") return;
      // Turned to at the first words, a film is seen from its beginning.
      if (watching && session.index === 0 && held.part < 0.5) held = opening(session);
      speakCurrent();
    },

    setSleep(sleep) {
      set({ sleep, sleepAt: typeof sleep === "number" ? Date.now() + sleep * 60_000 : null });
      // A natural voice takes it up in the line it is reading; the system's, at its next verse.
      if (get().status === "playing" && session?.natural) natural?.fade(sleepLeft());
    },
  };
});

// The lock screen and the system's own controls follow the natural voices.
useSpeech.subscribe(({ status, place, lines, line, rate, pause, resume, step }) => {
  const { library } = useReader.getState();
  const reads = status !== "idle" && status !== "novoice" && session?.natural === true;
  const lasts = secondsLeft(lines, 0, rate);
  showControls(
    reads && place !== null && library.status === "ready"
      ? {
          book: place.book,
          title: `${chapterBook(library.books, place.book)} ${place.chapter}`,
          translation: library.info.name,
          playing: status !== "paused",
          lasts,
          at: lasts - secondsLeft(lines, line, rate),
        }
      : null,
    // A phone may have stopped the sound itself, and then play is pressed while Sinai still reads.
    {
      play: () => (useSpeech.getState().status === "paused" ? resume() : natural?.wake()),
      pause,
      step,
    },
  );
});

/**
 * Where in its film the chapter being read is, in the film's own seconds, however fast it is read;
 * null while a voice is being made ready, or waits.
 */
export function filmTime(film: Film): number | null {
  const [line, place] = [film.lines[session?.index ?? -1], natural?.place() ?? null];
  if (line === undefined || place === null) return null;
  const { rate } = useSpeech.getState();
  const { into, lasts } = place;
  if (into < 0) return line.at + into * rate;
  if (into > lasts) return line.at + line.dur + (into - lasts) * rate;
  return line.at + (into / lasts) * line.dur;
}

/** Where in its film the chapter waits while it is paused. */
export function filmHeld(film: Film): number {
  const line = film.lines[session?.index ?? 0];
  if (line === undefined) return 0;
  return line.at + held.part * (held.part < 0 ? useSpeech.getState().rate : line.dur);
}

/** Lets the sounds of the film follow it to `time`, or rest (null). */
export function soundsAt(time: number | null): void {
  if (time === null) desk?.rest();
  else desk?.follow(time, useSpeech.getState().rate);
}

/** How many words of the line being read have been begun: `words` are the line's. */
export function wordsHeard(words: readonly string[]): number {
  const { status, rate } = useSpeech.getState();
  if (status !== "playing") return held.words;
  if (speaking === null) return wordsBegun(words, natural?.heard() ?? 0);
  if (spokenTo === null) {
    // This voice does not tell where it is: reckon it from the time.
    const letters = words.reduce((sum, word) => sum + word.length + 1, 0);
    const seconds = (performance.now() - spokenSince) / 1000;
    return wordsBegun(words, Math.min(1, (seconds * PACE * rate) / letters));
  }
  let at = 0;
  return words.filter((word) => {
    const begins = at;
    at += word.length + 1;
    return begins <= (spokenTo ?? 0);
  }).length;
}

/** About how long the lines from `line` on take to read, in seconds. */
export function secondsLeft(lines: readonly Line[], line: number, rate: number): number {
  return (
    lines
      .slice(line)
      .reduce((sum, { text }, at) => sum + text.length / PACE + pauseBefore(lines, line + at), 0) /
    rate
  );
}

/** The language of the translation open in the reader. */
export function currentLanguage(): string | null {
  const { library } = useReader.getState();
  return library.status === "ready" ? library.info.language : null;
}

/** Whether the web view can read with the system's voices. Android's cannot. */
export const readsWithSystem = () => engine() !== null && Utterance() !== null;

/** Whether anything can read: a voice of the system's own, or natural voices, here or offered. */
function canRead(voices: readonly SpeechSynthesisVoice[]): boolean {
  const natural = useNaturalVoices.getState().packs.some((pack) => pack.usable);
  return natural || (voices.length > 0 && readsWithSystem());
}

/** Takes the device's own voices as they are now. */
function readVoices() {
  const synth = engine();
  const voices = (synth?.getVoices() ?? []).filter((voice) => voice.localService);
  const before = useSpeech.getState().deviceVoices;
  const same =
    before.length === voices.length &&
    before.every((voice, index) => voice.voiceURI === voices[index]?.voiceURI);
  const available = canRead(voices);
  if (same && useSpeech.getState().available === available) return;
  useSpeech.setState({ deviceVoices: same ? before : voices, available });
}

// A natural voice downloaded or removed changes whether there is anything to read with. If reading
// was waiting for it, reading starts.
useNaturalVoices.subscribe((state, before) => {
  if (state.packs === before.packs) return;
  const { available, deviceVoices, status, missing, start } = useSpeech.getState();
  const can = canRead(deviceVoices);
  if (available !== can) useSpeech.setState({ available: can });
  if (status === "novoice" && installedFor(state.packs, missing ?? "") !== null) {
    start(session?.queue[session.index]?.verse);
  }
});

// A phone stops the sound while it is locked or shows another app, and does not always start it again.
globalThis.document?.addEventListener("visibilitychange", () => {
  if (!document.hidden && useSpeech.getState().status === "playing") natural?.wake();
});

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

/** Opens a chapter and reads it aloud, from a page that shows no text. */
export async function readAloudAt(place: Location): Promise<void> {
  // Inside the press, before the chapter is there: on the iPhone sound may only start so.
  audio().wake();
  await useReader.getState().goTo(place);
  useSpeech.getState().start();
}

/**
 * Watches the film of a chapter: from its beginning, or from the word it is being read at. A film
 * that is not on this device is asked about first (`FilmFetch`), and nothing is fetched or begun.
 */
export async function watch({ book, chapter }: Location): Promise<void> {
  const { library } = useReader.getState();
  const film = library.status === "ready" ? filmAt(library.info.id, { book, chapter }) : null;
  if (film !== null && !onDevice(film)) {
    useKept.getState().ask({ book, chapter });
    return;
  }
  const { status, place, setOnPage, setWatching, resume, stop } = useSpeech.getState();
  setOnPage(false);
  setWatching(true);
  if (place?.book === book && place.chapter === chapter) {
    if (status === "paused") resume();
    return;
  }
  stop();
  await readAloudAt({ book, chapter });
}

/** Fetches the film of a chapter, at the reader's press, and watches it once it is here. */
export async function fetchAndWatch(place: Location, film: Film): Promise<void> {
  // Inside the press: on the iPhone sound may only start so, and the film comes a while after.
  audio().wake();
  if (!(await useKept.getState().fetch(film.folder))) return;
  // Asked about something else, or nothing, in the meantime: it is kept, and not begun.
  const { asked, ask } = useKept.getState();
  if (asked?.book !== place.book || asked.chapter !== place.chapter) return;
  ask(null);
  await watch(place);
}

/** For tests: forgets what is being read without touching the voice. */
export function resetSpeech(): void {
  generation++;
  session = null;
  speaking = null;
  natural?.hush();
  natural = null;
  desk = null;
  unwatch?.();
  unwatch = null;
  useSpeech.setState({
    available: false,
    deviceVoices: [],
    status: "idle",
    place: null,
    verse: null,
    lines: [],
    line: 0,
    missing: null,
    problem: null,
    rate: 1,
    voices: {},
    onPage: false,
    markHeard: undefined,
    watching: false,
    film: null,
    asking: false,
    marked: null,
    sleep: null,
    sleepAt: null,
  });
}
