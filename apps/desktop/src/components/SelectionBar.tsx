import { BookHeart, Copy, Eraser, Image, NotebookPen, Share2, Star, Users } from "lucide-react";
import {
  type KeyboardEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import type { Colour } from "../types";

/** The highlight colours, in the order they are offered. */
export const COLOURS: { colour: Colour; label: string }[] = [
  { colour: "yellow", label: "Yellow" },
  { colour: "green", label: "Green" },
  { colour: "blue", label: "Blue" },
  { colour: "pink", label: "Pink" },
  { colour: "purple", label: "Purple" },
];

const BAR_GAP = 10;
const EDGE = 12;
const BAR_HEIGHT = 40;
/** Below this, the bar would run under the top bar, so it goes below the selection instead. */
const TOP_ROOM = 104;

/** A finger, not a mouse: a phone or a tablet. */
const TOUCH = "(pointer: coarse)";

function subscribe(onChange: () => void) {
  const query = typeof window === "undefined" ? undefined : window.matchMedia?.(TOUCH);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

const isTouch = () =>
  typeof window !== "undefined" && (window.matchMedia?.(TOUCH).matches ?? false);

/**
 * Whether the screen is touched. There the bar sits at the foot of the screen. The system draws its own menu (Copy,
 * Look Up) beside selected text there, and a bar beside the text would be under it.
 */
export function useTouch(): boolean {
  return useSyncExternalStore(subscribe, isTouch, () => false);
}

/**
 * How far to scroll for the verses picked to come out from behind the docked bar, whose top is at
 * `bar`. Verses too long for the room left keep their start in sight.
 */
export const behindBar = (verses: { top: number; bottom: number }, bar: number): number =>
  Math.max(0, Math.min(verses.bottom + BAR_GAP - bar, verses.top - TOP_ROOM));

interface Position {
  left: number;
  top: number;
  below: boolean;
}

/**
 * The small bar over selected verses: colour them, write a note on them, star them, learn them by
 * heart, copy or share them, or make a picture of them.
 *
 * `measure` says where the selection is on screen now. The bar follows it as the text scrolls,
 * and steps aside while it is out of view. On a touch screen it is docked at the foot instead,
 * its buttons named, on two rows where one is too narrow.
 *
 * Verses picked from the keyboard give it the focus: the arrow keys go along its buttons, Tab goes
 * back to the verse with the verses still picked, and so does the focus when the bar goes away.
 */
export function SelectionBar({
  label,
  pick,
  current,
  highlighted,
  measure,
  onHighlight,
  onNote,
  onCopy,
  onPicture,
  onShare,
  favourite,
  onFavourite,
  byHeart = null,
  onByHeart,
  namesLabel,
  onNames,
}: {
  /** The verses selected, as a reference: `16–18`. */
  label: string;
  /** What was picked from the keyboard, or null: the bar takes the focus, once for each. */
  pick: object | null;
  /** The colour every selected verse already has, if they share one. */
  current: Colour | null;
  /** Some selected verse is highlighted, so the highlight can be taken away. */
  highlighted: boolean;
  measure: () => DOMRect | null;
  onHighlight: (colour: Colour | null) => void;
  onNote: () => void;
  onCopy: () => void;
  /** Makes a picture of the verses. */
  onPicture: () => void;
  /** Hands the verses to the system to send on, where it can: offered on a touch screen. */
  onShare?: (() => void) | undefined;
  /** Every selected verse is already a favourite. */
  favourite: boolean;
  onFavourite: () => void;
  /** The verses are being learnt by heart; null where they are too many to learn at once. */
  byHeart?: boolean | null;
  onByHeart?: () => void;
  /** What the button for the people and places named is called; undefined where none are. */
  namesLabel?: string | undefined;
  /** Shows who and what the verses name, by the button at `anchor`. */
  onNames?: (anchor: DOMRect, byKeys: boolean) => void;
}) {
  const docked = useTouch();
  const [position, setPosition] = useState<Position | null>(null);

  useLayoutEffect(() => {
    if (docked) return;
    const place = () => {
      const box = measure();
      if (box === null || box.bottom < 0 || box.top > window.innerHeight) {
        setPosition(null);
        return;
      }
      const below = box.top < TOP_ROOM;
      setPosition({
        left: Math.max(EDGE, Math.min(box.left + box.width / 2, window.innerWidth - EDGE)),
        // Under verses that run past the foot of the window it would be out of sight.
        top: below
          ? Math.min(box.bottom + BAR_GAP, window.innerHeight - EDGE - BAR_HEIGHT)
          : box.top - BAR_GAP,
        below,
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [measure, docked]);

  const bar = useRef<HTMLDivElement>(null);
  /** Where the focus was before the bar took it. */
  const before = useRef<HTMLElement | null>(null);
  const taken = useRef<object | null>(null);
  const shown = docked || position !== null;
  useLayoutEffect(() => {
    const box = bar.current;
    if (!shown || box === null || pick === null || taken.current === pick) return;
    taken.current = pick;
    const at = document.activeElement;
    if (at instanceof HTMLElement && !box.contains(at)) before.current = at;
    box.querySelector("button")?.focus({ preventScroll: true });
  }, [shown, pick]);

  const giveBack = useCallback(() => {
    if (before.current?.isConnected !== true) return false;
    before.current.focus({ preventScroll: true });
    return true;
  }, []);
  /** The button that had the focus as the bar went away. */
  const held = useRef<HTMLElement | null>(null);
  // However the bar goes away: something done, Escape, or the verses scrolled out of sight.
  const hold = useCallback(
    (box: HTMLDivElement) => {
      bar.current = box;
      // In development React lets go of every element once and takes it up again.
      if (box.contains(held.current)) held.current?.focus({ preventScroll: true });
      held.current = null;
      return () => {
        const at = document.activeElement;
        if (at instanceof HTMLElement && box.contains(at)) {
          held.current = at;
          giveBack();
        }
        bar.current = null;
      };
    },
    [giveBack],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons: (Element | null)[] = [...event.currentTarget.querySelectorAll("button")];
    const at = buttons.indexOf(document.activeElement);
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = (at + 1) % buttons.length;
        break;
      case "ArrowLeft":
        next = at <= 0 ? buttons.length - 1 : at - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = buttons.length - 1;
        break;
      case "ArrowUp":
      case "ArrowDown":
        // Nothing here, nor in the listening view behind it, which goes line by line.
        event.stopPropagation();
        return;
      case "Tab":
        if (!giveBack()) return;
        event.preventDefault();
        event.stopPropagation();
        return;
      case "Enter":
      case " ":
        // The key that picked the verse, still held down, is not a press of the first button.
        if (event.repeat) event.preventDefault();
        return;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.querySelectorAll("button")[next]?.focus({ preventScroll: true });
  };

  if (!shown) return null;
  const action = docked ? "bar-button gap-1.5 px-2" : "bar-button size-7 justify-center";

  return createPortal(
    <div
      ref={hold}
      role="toolbar"
      aria-label={`${/^\d+$/.test(label) ? "Verse" : "Verses"} ${label}`}
      onKeyDown={onKeyDown}
      className={docked ? "selection-bar rise" : "selection-bar pop"}
      data-docked={docked ? "" : undefined}
      style={
        docked || position === null
          ? undefined
          : {
              left: position.left,
              top: position.top,
              translate: position.below ? "-50% 0" : "-50% -100%",
              transformOrigin: position.below ? "top" : "bottom",
            }
      }
      // Pressing the bar must not clear the text selection it acts on.
      onPointerDown={(event) => event.preventDefault()}
    >
      <span className="selection-part">
        <span className="px-1.5 font-semibold text-[11.5px] text-faint tabular-nums">{label}</span>
        <span className="selection-colours flex items-center gap-1 px-0.5">
          {COLOURS.map(({ colour, label: name }) => (
            <button
              key={colour}
              type="button"
              className="swatch"
              data-colour={colour}
              aria-label={`Highlight ${name.toLowerCase()}`}
              aria-pressed={current === colour}
              title={name}
              onClick={() => onHighlight(colour)}
            />
          ))}
          {highlighted ? (
            <button
              type="button"
              className="bar-button size-7 justify-center"
              aria-label="Remove highlight"
              title="Remove highlight"
              onClick={() => onHighlight(null)}
            >
              <Eraser size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}
        </span>
      </span>
      {docked ? null : <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-line" />}
      <span className="selection-part">
        <button type="button" className="bar-button gap-1.5 px-2" onClick={onNote}>
          <NotebookPen size={15} strokeWidth={1.75} aria-hidden="true" />
          Note
        </button>
        <button
          type="button"
          className={action}
          aria-label={favourite ? "Remove from favourites" : "Add to favourites"}
          title={favourite ? "Remove from favourites" : "Add to favourites"}
          aria-pressed={favourite}
          data-favourite={favourite ? "" : undefined}
          onClick={onFavourite}
        >
          <Star size={15} strokeWidth={1.75} aria-hidden="true" />
          {docked ? "Favourite" : null}
        </button>
        {byHeart === null || onByHeart === undefined ? null : (
          <button
            type="button"
            className={action}
            aria-label={byHeart ? "Stop learning by heart" : "Learn by heart"}
            title={byHeart ? "Stop learning by heart" : "Learn by heart"}
            aria-pressed={byHeart}
            data-learning={byHeart ? "" : undefined}
            onClick={onByHeart}
          >
            <BookHeart size={15} strokeWidth={1.75} aria-hidden="true" />
            {docked ? "By heart" : null}
          </button>
        )}
        <button
          type="button"
          className={action}
          aria-label="Copy verses"
          title="Copy verses"
          onClick={onCopy}
        >
          <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
          {docked ? "Copy" : null}
        </button>
        <button
          type="button"
          className={action}
          aria-label="Make a picture"
          title="Make a picture"
          onClick={onPicture}
        >
          <Image size={15} strokeWidth={1.75} aria-hidden="true" />
          {docked ? "Picture" : null}
        </button>
        {namesLabel === undefined || onNames === undefined ? null : (
          <button
            type="button"
            // A finger taps the name itself, and a phone's bar has no room for another: there it is
            // for the keys and a screen reader, and seen while it has the focus.
            className={docked ? `${action} sr-only focus-visible:not-sr-only` : action}
            aria-label={namesLabel}
            title={namesLabel}
            onClick={(event) =>
              onNames(event.currentTarget.getBoundingClientRect(), event.detail === 0)
            }
          >
            <Users size={15} strokeWidth={1.75} aria-hidden="true" />
            {docked ? "Names" : null}
          </button>
        )}
        {docked && onShare !== undefined ? (
          <button type="button" className={action} aria-label="Share verses" onClick={onShare}>
            <Share2 size={15} strokeWidth={1.75} aria-hidden="true" />
            Share
          </button>
        ) : null}
      </span>
    </div>,
    document.body,
  );
}
