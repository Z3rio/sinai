import { BookHeart, Copy, Eraser, Image, NotebookPen, Share2, Star } from "lucide-react";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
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
 */
export function SelectionBar({
  label,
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
}: {
  /** The verses selected, as a reference: `16–18`. */
  label: string;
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
        top: below ? box.bottom + BAR_GAP : box.top - BAR_GAP,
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

  if (!docked && position === null) return null;
  const action = docked ? "bar-button gap-1.5 px-2" : "bar-button size-7 justify-center";

  return createPortal(
    <div
      role="toolbar"
      aria-label={`Verses ${label}`}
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
