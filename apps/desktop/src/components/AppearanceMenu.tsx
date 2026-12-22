import { Minus, Plus, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  type Grain,
  type Headings,
  type Look,
  type TextLayout,
  type Theme,
  useAppearance,
  type Width,
  type WordsOfJesus,
} from "../appearance";
import { useCompact } from "../compact";
import { isText, useWorkspace } from "../workspace/store";
import { nameOf, widthOf } from "../workspace/width";
import { stepped, useZoom, zoomsWindow } from "../zoom";

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const LOOKS: { value: Look; label: string }[] = [
  { value: "inset", label: "Inset" },
  { value: "edge", label: "Edge" },
];

const WORDS_OF_JESUS: { value: WordsOfJesus; label: string }[] = [
  { value: "red", label: "In red" },
  { value: "plain", label: "Like the text" },
];

const HEADINGS: { value: Headings; label: string }[] = [
  { value: "shown", label: "Shown" },
  { value: "hidden", label: "Hidden" },
];

const GRAIN: { value: Grain; label: string }[] = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
];

export const LAYOUTS: { value: TextLayout; label: string }[] = [
  { value: "verses", label: "Verse by verse" },
  { value: "paragraphs", label: "Paragraphs" },
];

export const WIDTHS: { value: Width; label: string }[] = [
  { value: "narrow", label: "Narrow" },
  { value: "medium", label: "Medium" },
  { value: "wide", label: "Wide" },
  { value: "full", label: "Full" },
];

export function AppearanceMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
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
    <div ref={menu} className="relative">
      <button
        type="button"
        className="icon-button"
        aria-label="Appearance"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <SlidersHorizontal size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 z-10 flex w-[272px] origin-top-right flex-col gap-3 rounded-xl border border-line-strong bg-raised p-3 shadow-[var(--shadow-pop)]">
          <AppearanceOptions />
        </div>
      ) : null}
    </div>
  );
}

/**
 * The choices of how the text and the window look. A phone has no room to choose the text's
 * width, and no window around the page, so it shows only the text and the theme.
 */
export function AppearanceOptions() {
  const appearance = useAppearance();
  const { theme, look, wordsOfJesus, headings, grain, set } = appearance;
  const compact = useCompact();
  // The text's layout and width are the leading pane's; they also become the defaults.
  const lead = useWorkspace((state) => {
    const tab = state.tabs[state.lead];
    return isText(tab) ? tab : null;
  });
  const layout = lead?.layout ?? appearance.layout;
  const width = lead === null ? appearance.width : nameOf(lead.width);
  const setText = (change: { layout?: TextLayout; width?: Width }) => {
    set(change);
    const { lead: id } = useWorkspace.getState();
    useWorkspace.getState().setText(id, {
      ...(change.layout === undefined ? {} : { layout: change.layout }),
      ...(change.width === undefined ? {} : { width: widthOf(change.width) }),
    });
  };

  return (
    <>
      <Zoom />
      <Choice
        label="Text"
        options={LAYOUTS}
        value={layout}
        onChange={(value) => setText({ layout: value })}
      />
      {compact ? null : (
        <Choice
          label="Text width"
          options={WIDTHS}
          value={width}
          onChange={(value) => setText({ width: value })}
        />
      )}
      <Choice
        label="Words of Jesus"
        options={WORDS_OF_JESUS}
        value={wordsOfJesus}
        onChange={(value) => set({ wordsOfJesus: value })}
      />
      <Choice
        label="Headings"
        options={HEADINGS}
        value={headings}
        onChange={(value) => set({ headings: value })}
      />
      <Choice
        label="Theme"
        options={THEMES}
        value={theme}
        onChange={(value) => set({ theme: value })}
      />
      <Choice
        label="Paper grain"
        options={GRAIN}
        value={grain}
        onChange={(value) => set({ grain: value })}
      />
      {compact ? null : (
        <Choice
          label="Window"
          options={LOOKS}
          value={look}
          onChange={(value) => set({ look: value })}
        />
      )}
    </>
  );
}

/** Smaller, larger, and back to where it was: the whole window on a computer, else the text. */
function Zoom() {
  const { level, set, step } = useZoom();
  const percent = `${Math.round(level * 100)}%`;
  const button =
    "grid h-7 w-11 flex-none place-items-center rounded-md text-muted transition-colors hover:text-ink disabled:opacity-35";
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-[11.5px] text-faint">
        {zoomsWindow() ? "Zoom" : "Text size"}
      </legend>
      <div className="flex rounded-lg bg-hover p-0.5">
        <button
          type="button"
          className={button}
          aria-label="Smaller"
          disabled={stepped(level, -1) === level}
          onClick={() => step(-1)}
        >
          <Minus size={14} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-live="polite"
          aria-label={level === 1 ? percent : `${percent}. Back to 100%`}
          title={level === 1 ? undefined : "Back to 100%"}
          onClick={() => set(1)}
          className="h-7 flex-1 rounded-md font-medium text-[12.5px] text-ink tabular-nums"
        >
          {percent}
        </button>
        <button
          type="button"
          className={button}
          aria-label="Larger"
          disabled={stepped(level, 1) === level}
          onClick={() => step(1)}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </fieldset>
  );
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  /** The option chosen; null when the setting lies between them. */
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-[11.5px] text-faint">{label}</legend>
      <div className="flex rounded-lg bg-hover p-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={`h-7 flex-1 rounded-md text-[12.5px] transition-colors ${
              option.value === value
                ? "bg-raised font-medium text-ink shadow-[var(--shadow-chip)]"
                : "text-muted hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
