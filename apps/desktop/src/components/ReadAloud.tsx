import {
  Captions,
  Check,
  Download,
  Headphones,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { loadLines } from "../lines";
import {
  downloadSize,
  installedFor,
  naturalUri,
  offeredFor,
  useNaturalVoices,
} from "../naturalVoices";
import { chapterBook } from "../navigation";
import {
  languageName,
  pickReader,
  RATES,
  rateLabel,
  readAloudAt,
  readsWithSystem,
  useSpeech,
  voiceName,
  voiceRegion,
  voicesFor,
  watchVoices,
} from "../speech";
import { useReader } from "../store";
import type { Book, Location } from "../types";
import { useIsLead } from "../workspace/pane";
import { registerCommand } from "../workspace/registry";
import { BAR_ROOM } from "../workspace/scrolling";
import { Segments } from "./Segments";
import { commandKey } from "./Shortcut";

/** The reading controls at the foot of the page, which hide what lies under them. */
const PLAYER_ROOM = 76;
/** After the reader scrolls by hand, the page is left where they put it for a while. */
const HANDS_OFF = 4000;

const languages = (): readonly string[] =>
  typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);

/**
 * Read aloud in the reader: answers the shortcut (Ctrl+Shift+U, as in Edge), and keeps the verse
 * being read on screen.
 */
export function useReadAloud(
  scroller: RefObject<HTMLElement | null>,
  verse: number | null,
  start: () => void,
  /** Whether this text answers the shortcut: with panes side by side, only the one being read. */
  active = true,
) {
  // Who speaks where, once the page has been drawn, so it is here when reading is asked for.
  const translation = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : null,
  );
  useEffect(() => {
    if (translation === null) return;
    const timer = setTimeout(() => void loadLines(translation), 1500);
    return () => clearTimeout(timer);
  }, [translation]);

  const starter = useRef(start);
  starter.current = start;
  const answers = useRef(active);
  answers.current = active;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!answers.current) return;
      if (!commandKey(event) || !event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "u") return;
      const speech = useSpeech.getState();
      if (!speech.available) return;
      event.preventDefault();
      if (speech.status === "idle" || speech.status === "novoice") starter.current();
      else speech.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Scrolling by hand means the reader wants to look elsewhere for now.
  const touched = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    const box = scroller.current;
    if (box === null) return;
    const mark = () => {
      touched.current = performance.now();
    };
    box.addEventListener("wheel", mark, { passive: true });
    box.addEventListener("touchmove", mark, { passive: true });
    return () => {
      box.removeEventListener("wheel", mark);
      box.removeEventListener("touchmove", mark);
    };
  }, [scroller]);

  // The verse being read is brought back into view once it leaves the screen, not every verse.
  useEffect(() => {
    const box = scroller.current;
    if (verse === null || box === null) return;
    if (performance.now() - touched.current < HANDS_OFF) return;
    let top = Number.POSITIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    for (const element of box.querySelectorAll(`[data-v="${verse}"]`)) {
      const rect = element.getBoundingClientRect();
      if (rect.height === 0) continue;
      top = Math.min(top, rect.top);
      bottom = Math.max(bottom, rect.bottom);
    }
    if (!Number.isFinite(top)) return;
    const view = box.getBoundingClientRect();
    if (top >= view.top + BAR_ROOM && bottom <= view.bottom - PLAYER_ROOM) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    box.scrollTo?.({
      top: Math.max(0, box.scrollTop + top - view.top - Math.max(96, box.clientHeight * 0.22)),
      behavior: still ? "auto" : "smooth",
    });
  }, [verse, scroller]);
}

/** The top bar's button: reads the chapter aloud, or stops. Hidden where there are no voices. */
export function ReadAloudButton({
  onStart,
  named = false,
}: {
  onStart: () => void;
  /** With its name beside the icon, as in the window's bar. */
  named?: boolean;
}) {
  const available = useSpeech((state) => state.available);
  // Saying there is no voice is not reading: a press tries again.
  const active = useSpeech((state) => state.status !== "idle" && state.status !== "novoice");
  if (!available) return null;
  const label = active ? "Stop reading aloud" : "Read aloud";
  return (
    <button
      type="button"
      className={named ? "bar-button" : "icon-button"}
      aria-pressed={active}
      aria-label={label}
      title={label}
      data-speaking={active ? "" : undefined}
      // Straight from the click: on the iPhone speech may only start from one.
      onClick={() => (active ? useSpeech.getState().stop() : onStart())}
    >
      <Headphones size={named ? 15 : 16} strokeWidth={1.75} aria-hidden="true" />
      {named ? <span className="bar-word">{active ? "Stop" : "Read aloud"}</span> : null}
    </button>
  );
}

/** What the window's bar and Go to read aloud: the leading pane, as `run` starts it. */
export function useReadAloudCommand(run: () => void, lead: boolean) {
  const latest = useRef(run);
  latest.current = run;
  // Whether anything can read here: the bar shows the button once it is known.
  useEffect(() => watchVoices(), []);
  useEffect(() => {
    void useNaturalVoices.getState().load();
  }, []);
  useEffect(() => {
    if (!lead) return;
    return registerCommand({
      id: "read-aloud",
      title: "Read aloud",
      words: "listen speech voice",
      icon: Headphones,
      when: () => useSpeech.getState().available,
      run: () => latest.current(),
    });
  }, [lead]);
}

/** On a page that shows no text, home or a book's own: Read aloud opens this chapter and reads it. */
export function ReadsAloud({ book, chapter }: Location) {
  useReadAloudCommand(() => void readAloudAt({ book, chapter }), useIsLead());
  return null;
}

/** Where a voice for a language Sinai has none for is to be had. */
const moreVoices = () =>
  readsWithSystem()
    ? "Voices are added in the system's speech settings."
    : "Here Sinai reads aloud in English only.";

/** The controls at the foot of the page while the chapter is read aloud and followed there. */
export function ReadAloudBar({ books }: { books: readonly Book[] }) {
  const status = useSpeech((state) => state.status);
  const place = useSpeech((state) => state.place);
  const verse = useSpeech((state) => state.verse);
  const missing = useSpeech((state) => state.missing);
  const problem = useSpeech((state) => state.problem);
  const onPage = useSpeech((state) => state.onPage);
  const offered = useNaturalVoices((state) => offeredFor(state.packs, missing ?? "") !== null);
  if (status === "idle" || (!onPage && status !== "novoice")) return null;
  const { toggle, step, stop, setOnPage } = useSpeech.getState();

  if (status === "novoice") {
    return (
      <div role="status" className="speech-bar speech-bar-note pop">
        <div className="flex min-w-0 flex-1 flex-col gap-2 px-2 py-1.5">
          <p className="text-[12.5px] text-muted leading-[1.4]">
            <span className="font-medium text-ink">
              There is no {languageName(missing ?? "")} voice on this device{offered ? " yet" : ""}.
            </span>{" "}
            {offered ? null : moreVoices()}
          </p>
          <NaturalVoiceDownload language={missing ?? ""} offer />
        </div>
        <button
          type="button"
          className="bar-button size-7 flex-none justify-center self-start"
          aria-label="Close"
          title="Close"
          onClick={stop}
        >
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    );
  }

  const playing = status === "playing" || status === "turning";
  const where =
    place === null
      ? ""
      : `${chapterBook(books, place.book)} ${place.chapter}${verse === null ? "" : `:${verse}`}`;
  return (
    <div role="toolbar" aria-label="Read aloud" className="speech-bar pop">
      <button
        type="button"
        className="bar-button size-8 justify-center"
        aria-label="Previous verse"
        title="Previous verse"
        disabled={status === "turning"}
        onClick={() => step(-1)}
      >
        <SkipBack size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="speech-play"
        aria-label={playing ? "Pause" : "Go on reading"}
        title={playing ? "Pause" : "Go on reading"}
        onClick={toggle}
      >
        {playing ? (
          <Pause size={15} strokeWidth={2} aria-hidden="true" />
        ) : (
          <Play size={15} strokeWidth={2} aria-hidden="true" className="translate-x-px" />
        )}
      </button>
      <button
        type="button"
        className="bar-button size-8 justify-center"
        aria-label="Next verse"
        title="Next verse"
        disabled={status === "turning"}
        onClick={() => step(1)}
      >
        <SkipForward size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <span className="speech-place" aria-live="off" title={problem ?? undefined}>
        {problem ?? where}
      </span>
      <span aria-hidden="true" className="mx-0.5 h-5 w-px flex-none bg-line" />
      <SpeechSettings />
      <button
        type="button"
        className="bar-button size-8 justify-center"
        aria-label="Listening view"
        title="Listening view"
        onClick={() => setOnPage(false)}
      >
        <Captions size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="bar-button size-8 justify-center"
        aria-label="Stop reading aloud"
        title="Stop"
        onClick={stop}
      >
        <X size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

/** The speed, the sleep timer and the voice, behind the speed shown in the controls. */
export function SpeechSettings() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const rate = useSpeech((state) => state.rate);
  const sleeping = useSpeech((state) => state.sleep !== null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="speech-settings relative flex-none">
      <button
        type="button"
        className="bar-button min-w-9 justify-center gap-1 px-1.5 font-medium tabular-nums"
        aria-label={`Speed ${rateLabel(rate)}, sleep timer${sleeping ? " on" : ""} and voice`}
        title="Speed, sleep timer and voice"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        {sleeping ? <Moon size={13} strokeWidth={1.75} aria-hidden="true" /> : null}
        {rateLabel(rate)}
      </button>
      {open ? (
        <div className="pop absolute right-0 bottom-full mb-2.5 flex w-[256px] origin-bottom-right flex-col gap-3 whitespace-normal rounded-xl border border-line-strong bg-raised p-3 shadow-[var(--shadow-pop)]">
          <fieldset>
            <legend className="mb-1.5 font-medium text-[11.5px] text-faint">Speed</legend>
            <SpeedChoice />
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 font-medium text-[11.5px] text-faint">Sleep timer</legend>
            <SleepChoice />
          </fieldset>
          <VoiceChoice />
        </div>
      ) : null}
    </div>
  );
}

const SPEEDS = RATES.map((rate) => ({ value: rate, label: rateLabel(rate) }));

/** How fast the voice reads. */
export function SpeedChoice() {
  const rate = useSpeech((state) => state.rate);
  return <Segments options={SPEEDS} value={rate} onChange={useSpeech.getState().setRate} />;
}

const SLEEP_CHOICES = [
  { value: 0, label: "Off" },
  { value: "chapter", label: "Chapter" },
  { value: 15, label: "15m" },
  { value: 30, label: "30m" },
  { value: 60, label: "1h" },
] as const;

/** When reading stops by itself: at the end of the chapter, or after a while, the voice fading out. */
function SleepChoice() {
  const sleep = useSpeech((state) => state.sleep);
  const sleepAt = useSpeech((state) => state.sleepAt);
  // The time left is said to the minute, so it is looked at again now and then.
  const [, look] = useState(0);
  useEffect(() => {
    if (sleepAt === null) return;
    const timer = setInterval(() => look((looked) => looked + 1), 10_000);
    return () => clearInterval(timer);
  }, [sleepAt]);
  const minutes = sleepAt === null ? 0 : Math.max(1, Math.ceil((sleepAt - Date.now()) / 60_000));
  return (
    <>
      <Segments
        options={SLEEP_CHOICES}
        value={sleep ?? 0}
        onChange={(chosen) => useSpeech.getState().setSleep(chosen === 0 ? null : chosen)}
        // Its one word needs more room than the numbers.
        className="[&>button:nth-child(2)]:flex-[1.7]"
      />
      {sleep === null ? null : (
        <p role="status" className="mt-1.5 text-[11.5px] text-faint leading-[1.35]">
          {sleep === "chapter"
            ? "Reading stops at the end of this chapter."
            : `The voice fades out in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`}
        </p>
      )}
    </>
  );
}

/** The voices for the language being read, and the natural one to download where there is one. */
export function VoiceChoice() {
  const deviceVoices = useSpeech((state) => state.deviceVoices);
  const saved = useSpeech((state) => state.voices);
  const packs = useNaturalVoices((state) => state.packs);
  const language = useReader((state) =>
    state.library.status === "ready" ? state.library.info.language : null,
  );
  const voices = useMemo(
    () => (language === null ? [] : voicesFor(deviceVoices, language, languages())),
    [deviceVoices, language],
  );
  const reader =
    language === null
      ? null
      : pickReader(deviceVoices, packs, language, saved[language], languages());
  const natural = language === null ? null : installedFor(packs, language);
  const offered = language !== null && offeredFor(packs, language) !== null;
  const elsewhere = !offered && readsWithSystem() && packs.some((pack) => pack.usable);

  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-1 font-medium text-[11.5px] text-faint">
          Voice{language === null ? "" : ` for ${languageName(language)}`}
        </legend>
        {voices.length === 0 && natural === null ? (
          <p className="voice-none text-[12.5px] text-muted leading-[1.5]">
            There is no voice for it on this device{offered ? " yet" : ""}.{" "}
            {offered ? null : moreVoices()}
          </p>
        ) : null}
        <div className="voice-list -mx-1.5 flex flex-col gap-0.5">
          {natural === null ? null : (
            <button
              type="button"
              aria-pressed={reader?.kind === "natural"}
              onClick={() => useSpeech.getState().setVoice(naturalUri(natural.id))}
              className="translation-row min-h-10"
            >
              <span className="flex min-w-0 flex-col items-start">
                <span className="truncate text-[13px] text-ink">Natural voices</span>
                <span className="text-[11.5px] text-faint">A voice for each who speaks</span>
              </span>
              {reader?.kind === "natural" ? (
                <Check
                  size={14}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="ml-auto flex-none text-accent"
                />
              ) : null}
            </button>
          )}
          {voices.map((voice) => {
            const chosen = reader?.kind === "system" && voice.voiceURI === reader.voice.voiceURI;
            const region = voiceRegion(voice);
            return (
              <button
                key={voice.voiceURI}
                type="button"
                aria-pressed={chosen}
                onClick={() => useSpeech.getState().setVoice(voice.voiceURI)}
                className="translation-row min-h-10"
              >
                <span className="flex min-w-0 flex-col items-start">
                  <span className="truncate text-[13px] text-ink">{voiceName(voice)}</span>
                  {region === null ? null : (
                    <span className="text-[11.5px] text-faint">{region}</span>
                  )}
                </span>
                {chosen ? (
                  <Check
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="ml-auto flex-none text-accent"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </fieldset>
      {language === null ? null : <NaturalVoiceDownload language={language} />}
      {elsewhere ? (
        <p className="natural-voices border-line border-t pt-2.5 text-[11.5px] text-faint leading-[1.35]">
          Sinai's natural voices read in English only, for now.
        </p>
      ) : null}
    </>
  );
}

/**
 * The natural voices for the language being read: how far they have come (`fetchVoices` begins it),
 * a way to remove them, and, where that was done or could not be, a way to download them.
 */
export function NaturalVoiceDownload({
  language,
  offer = false,
}: {
  language: string;
  /** Only while there is something to offer: nothing once the voices are here. */
  offer?: boolean;
}) {
  const pack = useNaturalVoices((state) => offeredFor(state.packs, language));
  const progress = useNaturalVoices((state) =>
    pack === null ? undefined : state.progress[pack.id],
  );
  const problem = useNaturalVoices((state) =>
    pack === null ? undefined : state.problems[pack.id],
  );
  if (pack === null || (offer && pack.installed)) return null;
  const { download, cancel, remove } = useNaturalVoices.getState();
  const size = downloadSize(pack.size);

  const get = async () => {
    // Asking for them is choosing them.
    if (await download(pack.id)) useSpeech.getState().setVoice(naturalUri(pack.id));
  };

  let body: ReactNode;
  if (progress !== undefined) {
    const percent = Math.round(progress * 100);
    body = (
      <>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 text-[12.5px] text-muted">
            Downloading the natural voices
          </span>
          <button
            type="button"
            className="bar-button h-6 px-1.5 text-[12px]"
            onClick={() => cancel(pack.id)}
          >
            Cancel
          </button>
        </div>
        <div
          role="progressbar"
          aria-label="Natural voices download"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-hover"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${percent}%` }}
          />
        </div>
      </>
    );
  } else if (pack.installed) {
    body = (
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[12.5px] text-muted">
          Natural voices on this device
        </span>
        <button
          type="button"
          className="bar-button h-6 px-1.5 text-[12px]"
          onClick={() => void remove(pack.id)}
        >
          Remove
        </button>
      </div>
    );
  } else {
    body = (
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[12.5px] text-muted leading-[1.35]">
          Natural voices ({size})
        </span>
        <button
          type="button"
          className="bar-button h-6 gap-1 px-1.5 font-medium text-[12px] text-ink"
          onClick={() => void get()}
        >
          <Download size={13} strokeWidth={1.75} aria-hidden="true" />
          Download
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Natural voices" className="natural-voices border-line border-t pt-2.5">
      {body}
      {problem === undefined || progress !== undefined ? null : (
        <p role="alert" className="mt-1 text-[11.5px] text-faint leading-[1.35]">
          {problem}
        </p>
      )}
      {pack.installed || progress !== undefined ? null : (
        <p className="mt-1 text-[11.5px] text-faint leading-[1.35]">
          A narrator, and other voices for those who speak, all made by a computer. Downloaded once,
          then they read without the internet.
        </p>
      )}
    </section>
  );
}
