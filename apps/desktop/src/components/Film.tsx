import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Film as Laid } from "../film";
import { drawingFile, drawingsNear, frameAt, lastIndex, lineAt } from "../film/film";
import { Press } from "../film/press";
import { reducedMotion } from "../motion";
import { filmHeld, filmTime, soundsAt, useSpeech } from "../speech";

const FILES = import.meta.glob<string>("../film/art/*/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
/** Where a drawing is to be fetched, by its file (`drawingFile`). */
export const drawingUrl = (file: string) => FILES[`../film/${file}`];

/** After this long without a touch the controls go, and leave the picture alone. */
const IDLE = 2800;

const load = async (file: string): Promise<ImageBitmap> => {
  const bytes = await (await fetch(file)).blob();
  // The colours are the two inks, not to be touched.
  return createImageBitmap(bytes, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
};

/**
 * The film of the chapter being read: its pictures over the whole view, and what is said, a part of
 * a line at a time, at the foot. The voice leads it; `line` is the line it is at.
 */
export function Film({
  film,
  line,
  language,
  title,
  children,
  written,
}: {
  film: Laid;
  line: number;
  language: string | undefined;
  title: ReactNode;
  /** What stands by the words: the verse, and what can be done with it. */
  children: ReactNode;
  /** A word as it is to be written. */
  written: (word: string) => ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const time = useRef(0);
  const { status, toggle, setWatching } = useSpeech();
  const playing = status === "playing";
  // Drawn afresh when the device has taken the drawing away, as a phone may in the background.
  const [drawn, setDrawn] = useState(0);

  // While reading waits, the picture goes to a line picked there. One that is put up while it waits,
  // as when a phone is turned, begins where the voice stopped.
  const waitsAt = useRef(-1);
  useEffect(() => {
    if (status === "paused" && waitsAt.current !== line) time.current = filmHeld(film);
    waitsAt.current = line;
  }, [film, line, status]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `drawn` begins it all again
  useEffect(() => {
    const [on, view] = [canvas.current, box.current];
    if (on === null || view === null) return;
    let press: Press;
    try {
      press = new Press(on);
    } catch {
      setWatching(false);
      useSpeech.setState({ problem: "This device cannot draw the film." });
      return;
    }
    let live = true;
    let frame = 0;
    const coming = new Set<string>();
    const need = (names: ReadonlySet<string>) => {
      press.keepOnly(names);
      for (const name of names) {
        const file = FILES[`../film/${drawingFile(film, name)}`];
        if (file === undefined || press.has(name) || coming.has(name)) continue;
        coming.add(name);
        load(file)
          .then((picture) => {
            if (live) press.add(name, picture);
            picture.close();
          })
          .catch(() => {})
          .finally(() => coming.delete(name));
      }
    };
    const calm = reducedMotion();
    let [seen, slow, glow, alive] = [0, 16, 0, 0];
    let [near, waiting, shown] = ["", false, ""];
    const draw = (stamp: number) => {
      frame = requestAnimationFrame(draw);
      const passed = Math.min(120, stamp - seen);
      seen = stamp;
      const { status: now } = useSpeech.getState();
      time.current = filmTime(film) ?? time.current;
      const at = time.current;
      showWords(view, film, at);

      const names = drawingsNear(film, at);
      const key = [...names].join();
      if (key !== near || coming.size > 0) need(names);
      near = key;
      // Standing still, it is drawn once and left, until another line is picked.
      const still = now !== "playing" && now !== "turning";
      const place = `${on.clientWidth} ${on.clientHeight} ${at}`;
      if (still && waiting && place === shown) return;

      const said = lineAt(film, at + 0.28);
      const god = said.said && film.lines[said.index]?.who === "God" ? 1 : 0;
      glow += (god - glow) * (still && waiting ? 1 : Math.min(1, passed / 650));
      const { a, b, mix, cut, tone } = frameAt(film, at, glow, calm);
      if (!press.has(a.art) || (b !== null && !press.has(b.art))) return;
      waiting = still;
      shown = place;
      if (!still && !calm) alive += passed / 1000;
      // A device that cannot keep up gets a coarser picture, not a jerky one. A window that is
      // hardly drawn at all, being behind others, says nothing of that.
      if (passed < 120) slow += (passed - slow) * 0.04;
      if (slow > 25 && press.fine > 0.65) {
        press.fine *= 0.85;
        slow = 16;
      }
      const foot = on.clientWidth < on.clientHeight ? 0.8 : 0.9;
      press.draw({ time: alive, a, b, mix, cut, tone, foot });
    };
    frame = requestAnimationFrame(draw);
    // Not once a frame: the sounds go on while the window is not seen.
    const sounds = setInterval(() => {
      const at = filmTime(film);
      soundsAt(useSpeech.getState().status === "playing" ? (at ?? time.current) : null);
    }, 100);
    const lost = (event: Event) => event.preventDefault();
    const back = () => setDrawn((times) => times + 1);
    on.addEventListener("webglcontextlost", lost);
    on.addEventListener("webglcontextrestored", back);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      clearInterval(sounds);
      soundsAt(null);
      on.removeEventListener("webglcontextlost", lost);
      on.removeEventListener("webglcontextrestored", back);
    };
  }, [film, drawn, setWatching]);

  // The controls go when nothing is touched for a while, and come at the first touch.
  useEffect(() => {
    const view = box.current?.closest<HTMLElement>(".listening");
    if (view == null) return;
    let timer = 0;
    const wake = () => {
      delete view.dataset.idle;
      clearTimeout(timer);
      if (playing) {
        timer = window.setTimeout(() => {
          view.dataset.idle = "";
        }, IDLE);
      }
    };
    wake();
    const woken = ["pointermove", "pointerdown", "keydown", "focusin"] as const;
    for (const name of woken) view.addEventListener(name, wake);
    return () => {
      clearTimeout(timer);
      delete view.dataset.idle;
      for (const name of woken) view.removeEventListener(name, wake);
    };
  }, [playing]);

  const said = film.lines[line];
  return (
    <div ref={box} className="film">
      {/* The dock's button and the space bar do what a press on the picture does. */}
      <canvas
        ref={canvas}
        onPointerDown={(event) => {
          // A first touch on a phone only brings the controls back.
          const idle = event.currentTarget.closest(".listening[data-idle]") !== null;
          event.currentTarget.dataset.wakes = idle && event.pointerType !== "mouse" ? "yes" : "no";
        }}
        onClick={(event) => {
          if (event.currentTarget.dataset.wakes !== "yes") toggle();
        }}
      />
      <div className="film-title">{title}</div>
      <div className="film-words" lang={language}>
        <div className="film-place">
          {said?.who == null ? null : <span className="listening-who">{said.who}</span>}
          {children}
        </div>
        <p
          className="film-line"
          data-line={line}
          data-by={said?.who == null ? undefined : "person"}
        >
          {said?.words.map((word, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a line's words never move
            <span key={at} data-word="">
              {written(word)}{" "}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

/** Shows the part of the line said at `time`, lit as far as it is said, and nothing in between. */
export function showWords(view: HTMLElement, film: Laid, time: number) {
  const { index, said } = lineAt(film, time);
  const line = film.lines[index];
  const first = film.lines[0]?.at ?? 0;
  // The voice turns to its next line a moment before the film leaves the last one, and the words
  // written are then the next line's: none of them are shown until the film is there too.
  const written = view.querySelector<HTMLElement>(".film-line")?.dataset.line === String(index);
  view.toggleAttribute("data-opens", time < first - 1.2);
  view.toggleAttribute("data-says", said && written);
  if (line === undefined) return;
  const part = Math.max(
    0,
    lastIndex(line.parts, (from) => line.at + (line.t[from] ?? 0) <= time + 0.1),
  );
  const [from, to] = [line.parts[part] ?? 0, line.parts[part + 1] ?? line.words.length];
  for (const [at, word] of view.querySelectorAll<HTMLElement>("[data-word]").entries()) {
    word.hidden = !written || at < from || at >= to;
    word.toggleAttribute("data-heard", line.at + (line.t[at] ?? 0) <= time + 0.05);
  }
}
