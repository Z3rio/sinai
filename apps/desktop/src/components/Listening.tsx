import {
  BookOpen,
  Clapperboard,
  Headphones,
  Info,
  NotebookPen,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Star,
  StickyNote,
  X,
} from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { verseInTranslations } from "../api";
import { happeningAt, languageOf, useChapterAbout, usePlainWords } from "../chapterAbout";
import { useCompact } from "../compact";
import { useKept, useOnDevice } from "../film/kept";
import type { Line, Speaker } from "../lines";
import { chapterBook } from "../navigation";
import { useMarked, useNotes } from "../notes";
import { useVerseSelection } from "../selection";
import { secondsLeft, useSpeech, wordsHeard } from "../speech";
import { useReader } from "../store";
import { openNotes } from "../study";
import { smallCapitals } from "../text";
import type { Book, Location, ModuleInfo } from "../types";
import { Film } from "./Film";
import { useTabInside } from "./Modal";
import { NotesPanel } from "./NotesPanel";
import { Print } from "./Print";
import { NaturalVoiceDownload, SpeechSettings } from "./ReadAloud";
import { VerseBar } from "./VerseBar";

/** After the reader scrolls by hand, the text is left where they put it for a while. */
const HANDS_OFF = 4000;
/** Speech longer than this, in letters, is set smaller, so that it fits a screen. */
const LONG = 150;

const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Whose words these are, for the page to be set by: God's, Jesus', someone else's, or none. */
const speakerKind = (who: Speaker | null) =>
  who === null
    ? undefined
    : who.name === "God" || who.name === "The Holy Spirit"
      ? "god"
      : who.name === "Jesus"
        ? "jesus"
        : "person";

const clock = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** The divine name in small capitals, as on the page. */
const written = (text: string): ReactNode =>
  text.split(/\b((?:LORD|GOD|JEHOVAH|HERREN|HERRE)(?:['’]?S)?)\b/).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one text never move
      <span key={index} className="mark-divine-name">
        {smallCapitals(part)}
      </span>
    ),
  );

/** The translation whose English is today's, to read an older one with. */
const TODAY = "bsb";

/**
 * Help to follow along while listening: what happens in this part of the chapter, from its guide,
 * and, beside an older English translation, the same verse in today's English.
 */
function PlainWords({
  place,
  verse,
  info,
  children,
}: {
  place: Location;
  verse: number;
  info: ModuleInfo;
  /** What stands here when there is nothing to help with. */
  children: ReactNode;
}) {
  const about = useChapterAbout(place.book, place.chapter, info.language);
  const happens = about == null ? null : happeningAt(about, verse);
  const older = languageOf(info.language) === "en" && info.id !== TODAY;
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    if (!older) return setToday(null);
    let live = true;
    // The verse before stays until this one is here, so nothing blinks between them.
    verseInTranslations(place.book, place.chapter, verse, info.id).then(
      (found) => {
        if (live) setToday(found.find(({ module }) => module === TODAY)?.text ?? null);
      },
      () => live && setToday(null),
    );
    return () => {
      live = false;
    };
  }, [older, place, verse, info.id]);

  if (happens === null && today === null) return about === undefined ? null : children;
  return (
    <section className="listening-plain" aria-label="In plain words">
      {happens === null ? null : (
        <>
          <h2>What is happening</h2>
          <p>{happens}</p>
        </>
      )}
      {today === null ? null : (
        <>
          <h2>In today’s English</h2>
          <p className="listening-today" lang="en">
            {written(today)}
          </p>
        </>
      )}
    </section>
  );
}

/** Whether the listening view lies over the window. */
export const useListening = () =>
  useSpeech(
    ({ status, onPage, place }) =>
      !onPage && place !== null && status !== "idle" && status !== "novoice",
  );

/**
 * The listening view: the chapter as a script, while it is read aloud. What is said stands large
 * under the name of who says it, the telling small between, and the words come into full ink as
 * they are heard. When God speaks the whole page turns to the deep ink of the book's part.
 */
export function Listening({ books }: { books: readonly Book[] }) {
  const place = useSpeech((state) => state.place);
  return useListening() && place !== null ? <Script books={books} place={place} /> : null;
}

function Script({ books, place }: { books: readonly Book[]; place: Location }) {
  const { lines, line: now, verse, problem, status, film, watching } = useSpeech();
  const reading = useReader((state) => state.reading);
  const info = useReader((state) => (state.library.status === "ready" ? state.library.info : null));
  const view = useRef<HTMLDivElement>(null);
  useTabInside(view);
  const text = useRef<HTMLDivElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const strip = useRef<HTMLButtonElement>(null);
  const touched = useRef(Number.NEGATIVE_INFINITY);
  const { toggle, seek, step, stop, setOnPage, setWatching } = useSpeech.getState();
  // A film that is not on this device yet is only heard, until the reader has it fetched.
  const here = useOnDevice(film);
  const watched = watching && here ? film : null;
  const plain = usePlainWords((state) => state.on);
  const compact = useCompact();

  const current = lines[now];
  const playing = status === "playing" || status === "turning";
  const cast = useMemo(
    () => [...new Set(lines.flatMap(({ who }) => (who === null ? [] : [who])))],
    [lines],
  );
  // In a chapter that is mostly telling, the telling is the text, not what stands between.
  const told = useMemo(() => {
    const letters = (some: readonly Line[]) => some.reduce((sum, { text }) => sum + text.length, 0);
    return letters(lines.filter(({ who }) => who === null)) > letters(lines) * 0.7;
  }, [lines]);

  useEffect(() => {
    const before = document.activeElement;
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);
  // A phone's study drawer lies over the view, which has the keys again once it is closed.
  const covered = useNotes((state) => state.panelOpen) && compact;
  useEffect(() => {
    if (!covered) view.current?.focus();
  }, [covered]);

  // What the reader does with a verse is what they do on the page: press its number.
  const chapter = `${place.book} ${place.chapter}`;
  const { highlights, favourites, noted } = useMarked(place);
  const { selection, marked, pickVerse, clear, press, measure } = useVerseSelection(text, chapter);
  const picking = marked !== null;
  // A press beside the verses picked lets go of them, and does no more.
  const lettingGo = useRef(false);

  // The notes stand in the place of the cast, once asked for; on a phone, in the study drawer.
  const [noting, setNoting] = useState(false);
  const notes = noting && !compact;
  useEffect(
    () =>
      useNotes.subscribe((state, before) => {
        const [writing, wrote] = [state.editing !== null, before.editing !== null];
        // The voice waits while a note is written, and the keys are the view's again after it.
        if (writing && !wrote) useSpeech.getState().pause();
        if (!writing && wrote) view.current?.focus();
        if ((writing && !wrote) || state.spotlight !== before.spotlight) setNoting(true);
      }),
    [],
  );
  const showNotes = (show: boolean) => {
    if (compact) return openNotes();
    if (!show) void useNotes.getState().finish();
    setNoting(show);
  };

  // The line being read is kept a little above the middle, but not while a verse is picked.
  const first = useRef(true);
  const shown = useRef(chapter);
  useLayoutEffect(() => {
    // Out of sight behind the film: found again, at once, on the way back.
    if (watched !== null) first.current = true;
    const box = watched === null ? text.current : null;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box == null || row == null || lines[now] === undefined) return;
    const jump = first.current || shown.current !== chapter;
    first.current = false;
    shown.current = chapter;
    if (!jump && (picking || performance.now() - touched.current < HANDS_OFF)) return;
    box.scrollTo?.({
      top:
        row.offsetTop -
        box.clientHeight * 0.42 +
        Math.min(row.offsetHeight, box.clientHeight * 0.6) / 2,
      behavior: jump || still() ? "instant" : "smooth",
    });
  }, [now, lines, chapter, picking, watched]);

  // Among many who speak, the one speaking is kept in view.
  const speakers = useRef<HTMLUListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks again when the speaker changes
  useEffect(() => {
    const [box, name] = [speakers.current, speakers.current?.querySelector("[data-on]")];
    if (box == null || name == null) return;
    const [around, at] = [box.getBoundingClientRect(), name.getBoundingClientRect()];
    if (at.left >= around.left && at.right <= around.right) return;
    box.scrollTo?.({
      left: box.scrollLeft + at.left - around.left,
      behavior: still() ? "instant" : "smooth",
    });
  }, [current?.who]);

  // What moves with the voice is written straight to the page, once a frame.
  useEffect(() => {
    const line = lines[now];
    if (line === undefined) return;
    const words = line.shown.split(" ");
    const { rate } = useSpeech.getState();
    const left = secondsLeft(lines, now, rate);
    const after = secondsLeft(lines, now + 1, rate);
    let frame = 0;
    const draw = () => {
      const heard = wordsHeard(words);
      const part = heard / words.length;
      const spans = text.current?.querySelectorAll<HTMLElement>("[data-word]") ?? [];
      // Paused, the line stands as far as it was heard, or in full ink if none of it was.
      const waiting = status !== "playing" && heard === 0;
      for (const [index, span] of spans.entries()) {
        span.toggleAttribute("data-heard", waiting || index < heard);
      }
      strip.current?.style.setProperty("--heard", `${part * 100}%`);
      if (time.current !== null) time.current.textContent = clock(left - part * (left - after));
      if (status === "playing") frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [lines, now, status]);

  // Over a film the page itself never turns.
  const by = watched === null ? speakerKind(current?.who ?? null) : undefined;
  const to = (line: number) => {
    touched.current = Number.NEGATIVE_INFINITY;
    seek(line);
  };
  const on = () => (now + 1 < lines.length ? to(now + 1) : step(1));

  // A verse of this chapter gone to from its note is read from there.
  useEffect(
    () =>
      useReader.subscribe(({ focus }, before) => {
        if (focus === null || focus === before.focus) return;
        const line = lines.findIndex(({ verse }) => verse >= focus.from);
        if (focus.book === place.book && focus.chapter === place.chapter && line !== -1) seek(line);
      }),
    [lines, place, seek],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest(".speech-settings, .drawer-notes") !== null) return;
    const button = target.closest("button") !== null && !text.current?.contains(target);
    if (event.key === " " && !button) toggle();
    else if (event.key === "ArrowDown" || event.key === "ArrowRight") on();
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") to(Math.max(0, now - 1));
    else if (event.key === "Escape") picking ? clear() : stop();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  /** A press on the strip: the line whose mark is there. */
  const onStrip = (event: MouseEvent<HTMLElement>) => {
    const marks = [...event.currentTarget.children];
    const at = marks.findIndex((mark) => event.clientX <= mark.getBoundingClientRect().right + 1);
    if (at !== -1) to(at);
  };

  const whoSpeaks =
    cast.length === 0 ? null : (
      <ul
        ref={speakers}
        className="listening-cast"
        aria-label="Who speaks"
        data-many={cast.length > 6 || undefined}
      >
        <li data-on={by === undefined || undefined}>Narrator</li>
        {cast.map((who) => (
          <li key={`${who.name} ${who.voice}`} data-on={who === current?.who || undefined}>
            {who.name}
          </li>
        ))}
      </ul>
    );
  const name = `${chapterBook(books, place.book)} ${place.chapter}`;
  const starred = verse !== null && favourites.has(verse);
  const note = verse === null ? undefined : noted.get(verse);
  const onNote = () => {
    const { show, startNote } = useNotes.getState();
    if (note !== undefined) show(note);
    else if (verse !== null)
      void startNote({ ...place, verse, end_chapter: place.chapter, end_verse: verse });
  };
  const starAndNote =
    verse === null ? null : (
      <>
        <button
          type="button"
          className="icon-button"
          aria-label={`Verse ${verse} a favourite`}
          aria-pressed={starred}
          title={starred ? "Remove from favourites" : "Add to favourites"}
          onClick={() => void useNotes.getState().setFavourite(place, verse, verse, !starred)}
        >
          <Star size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={
            note === undefined ? `Write a note on verse ${verse}` : `Your note on verse ${verse}`
          }
          aria-pressed={note !== undefined}
          title={note === undefined ? "Write a note" : "Your note"}
          onClick={onNote}
        >
          <StickyNote size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </>
    );
  return (
    <div
      ref={view}
      role="dialog"
      aria-modal="true"
      aria-label={`Listening to ${name}`}
      tabIndex={-1}
      className="listening tint"
      data-by={by}
      data-told={told ? "" : undefined}
      data-plain={plain && !notes ? "" : undefined}
      data-noting={notes ? "" : undefined}
      data-film={watched === null ? undefined : ""}
      inert={covered}
      onKeyDown={onKeyDown}
    >
      {watched === null ? null : (
        <Film
          film={watched}
          line={now}
          language={info?.language}
          written={written}
          title={
            <>
              <h1>{name}</h1>
              <p>{info?.name}</p>
            </>
          }
        >
          {verse === null ? null : <span>Verse {verse}</span>}
          {starAndNote}
        </Film>
      )}
      <header className="listening-head" data-tauri-drag-region>
        <button
          type="button"
          className="icon-button"
          aria-label="Stop reading aloud"
          title="Stop"
          onClick={stop}
        >
          <X size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
        {watched === null ? (
          <button type="button" className="bar-button" onClick={() => setOnPage(true)}>
            <BookOpen size={15} strokeWidth={1.75} aria-hidden="true" />
            Follow on the page
          </button>
        ) : (
          <button type="button" className="bar-button" onClick={() => setWatching(false)}>
            <Headphones size={15} strokeWidth={1.75} aria-hidden="true" />
            Only listen
          </button>
        )}
        <button
          type="button"
          className="bar-button"
          aria-pressed={plain && !notes}
          onClick={() => {
            usePlainWords.getState().setOn(notes || !plain);
            if (notes) showNotes(false);
          }}
        >
          <Info size={15} strokeWidth={1.75} aria-hidden="true" />
          In plain words
        </button>
        <button
          type="button"
          className="bar-button listening-notes"
          aria-label="Notes"
          aria-pressed={compact ? undefined : notes}
          onClick={() => showNotes(!notes)}
        >
          <NotebookPen size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Notes</span>
        </button>
      </header>

      <section
        className="listening-side"
        hidden={watched !== null && !notes && (!plain || info === null)}
      >
        <Print book={place.book} />
        <h1 className="listening-title">{name}</h1>
        <div className="listening-place">
          <p>
            {verse === null ? null : `Verse ${verse} · `}
            {info?.name}
          </p>
          {starAndNote}
        </div>
        {film === null || watched !== null || notes ? null : (
          <button
            type="button"
            className="listening-watch"
            onClick={() => (here ? setWatching(true) : useKept.getState().ask(place))}
          >
            <Clapperboard size={16} strokeWidth={1.75} aria-hidden="true" />
            Watch this chapter
          </button>
        )}
        {notes ? (
          <NotesPanel books={books} />
        ) : plain && info !== null ? (
          <PlainWords place={place} verse={verse ?? 1} info={info}>
            {watched === null ? whoSpeaks : null}
          </PlainWords>
        ) : (
          whoSpeaks
        )}
        {info === null || notes ? null : <NaturalVoiceDownload language={info.language} offer />}
      </section>

      <div
        ref={text}
        className="listening-text"
        hidden={watched !== null}
        lang={info?.language}
        onWheel={() => {
          touched.current = performance.now();
        }}
        onTouchMove={() => {
          touched.current = performance.now();
        }}
        onPointerDown={({ target }) => {
          lettingGo.current = picking && (target as Element).closest(".listening-number") === null;
          press(target);
        }}
        onClickCapture={(event) => {
          if (lettingGo.current) event.stopPropagation();
          lettingGo.current = false;
        }}
      >
        <ol key={chapter}>
          {lines.map((line, index) => {
            const kind = speakerKind(line.who);
            const speaks = line.who !== null && lines[index - 1]?.who !== line.who;
            const { verse: number } = line;
            const opens = number > 0 && lines[index - 1]?.verse !== number;
            const noteHere = noted.get(number);
            return (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a chapter's lines never move
                key={index}
                data-by={kind}
                data-long={line.text.length > LONG || undefined}
                data-past={index < now || undefined}
                data-v={number}
                data-selected={
                  marked !== null && number >= marked.from && number <= marked.to ? "" : undefined
                }
                data-highlight={highlights[number]}
                aria-current={index === now}
              >
                {speaks ? <span className="listening-who">{line.who?.name}</span> : null}
                {opens ? (
                  <span className="listening-verse">
                    <button
                      type="button"
                      tabIndex={number === verse ? 0 : -1}
                      className="listening-number"
                      data-favourite={favourites.has(number) ? "" : undefined}
                      aria-label={`Select verse ${number}`}
                      aria-pressed={marked !== null && number >= marked.from && number <= marked.to}
                      onClick={(event) => pickVerse(number, event.shiftKey, event.detail === 0)}
                    >
                      <span>{number}</span>
                    </button>
                    {noteHere === undefined ? null : (
                      <button
                        type="button"
                        tabIndex={-1}
                        className="listening-noted"
                        aria-label={`Your note on verse ${number}`}
                        onClick={() => useNotes.getState().show(noteHere)}
                      >
                        <StickyNote size={12} strokeWidth={2} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                ) : null}
                <button type="button" tabIndex={index === now ? 0 : -1} onClick={() => to(index)}>
                  {index === now
                    ? line.shown.split(" ").map((word, at) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a line's words never move
                        <span key={at} data-word="">
                          {at === 0 ? null : " "}
                          {written(word)}
                        </span>
                      ))
                    : written(line.shown)}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {selection === null || reading.status !== "ready" || info === null ? null : (
        <VerseBar
          selection={selection}
          page={text}
          measure={measure}
          clear={clear}
          chapter={reading.chapter}
          highlights={highlights}
          favourites={favourites}
          info={info}
          books={books}
        />
      )}

      <div className="listening-foot">
        {problem === null ? null : (
          <p role="status" className="listening-problem">
            {problem}
          </p>
        )}
        <div role="toolbar" aria-label="Read aloud" className="listening-dock">
          <button
            type="button"
            className="listening-key"
            aria-label="The line before"
            title="The line before"
            disabled={status === "turning"}
            onClick={() => to(Math.max(0, now - 1))}
          >
            <SkipBack size={17} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="listening-play"
            aria-label={playing ? "Pause" : "Go on reading"}
            title={playing ? "Pause" : "Go on reading"}
            onClick={toggle}
          >
            {playing ? (
              <Pause size={18} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play size={18} strokeWidth={2} aria-hidden="true" className="translate-x-px" />
            )}
          </button>
          <button
            type="button"
            className="listening-key"
            aria-label="The next line"
            title="The next line"
            disabled={status === "turning"}
            onClick={on}
          >
            <SkipForward size={17} strokeWidth={1.75} aria-hidden="true" />
          </button>
          {/* For the pointer only: the keys and the buttons beside it go line by line. */}
          <button
            ref={strip}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="listening-strip"
            // With little room for each, the marks stand closer.
            data-many={lines.length > 100 ? "very" : lines.length > 30 || undefined}
            onClick={onStrip}
          >
            {lines.map((line, index) => (
              <i
                // biome-ignore lint/suspicious/noArrayIndexKey: a chapter's lines never move
                key={index}
                style={{ flexGrow: line.text.length }}
                data-says={line.who !== null || undefined}
                data-at={index < now ? "past" : index === now ? "now" : undefined}
              />
            ))}
          </button>
          <span ref={time} className="listening-time" />
          <SpeechSettings />
        </div>
      </div>
    </div>
  );
}
