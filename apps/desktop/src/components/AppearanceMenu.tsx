import {
  BookOpen,
  BookOpenText,
  ChevronDown,
  Columns2,
  Minus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Look, type TextLayout, type Theme, useAppearance, type Width } from "../appearance";
import { useCompact } from "../compact";
import { useSettings } from "../settings";
import { runCommand } from "../workspace/registry";
import { isText, useWorkspace } from "../workspace/store";
import { nameOf, widthOf } from "../workspace/width";
import { stepped, useZoom, zoomsWindow } from "../zoom";
import { Segments } from "./Segments";
import { Shortcut } from "./Shortcut";

export const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const LOOKS: { value: Look; label: string }[] = [
  { value: "inset", label: "Inset" },
  { value: "edge", label: "Edge" },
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

/**
 * How things look while reading. On a computer (`desk`) it stands in the window's bar as "View"
 * and lays the panes out too; elsewhere it is an icon.
 */
export function AppearanceMenu({ desk = false }: { desk?: boolean }) {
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
        className={desk ? "bar-button" : "icon-button"}
        aria-label={desk ? "View" : "Appearance"}
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <SlidersHorizontal size={15} strokeWidth={1.75} aria-hidden="true" />
        {desk ? (
          <>
            <span className="bar-word">View</span>
            <ChevronDown size={12} strokeWidth={2} aria-hidden="true" className="text-faint" />
          </>
        ) : null}
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 z-10 flex w-[272px] origin-top-right flex-col gap-3 rounded-xl border border-line-strong bg-raised p-3 shadow-[var(--shadow-pop)]">
          <AppearanceOptions />
          {desk ? <Panes onChoose={() => setOpen(false)} /> : null}
          <button
            type="button"
            className="menu-foot"
            onClick={() => {
              setOpen(false);
              useSettings.getState().show();
            }}
          >
            All settings
            <Shortcut keys="," />
          </button>
        </div>
      ) : null}
    </div>
  );
}

const ARRANGEMENTS = [
  { command: "preset-reading", label: "Text alone", icon: BookOpen },
  { command: "preset-compare", label: "Two texts", icon: Columns2 },
  { command: "preset-study", label: "With notes", icon: BookOpenText },
];

/** The panes laid out in one press: things to do, not a choice that is kept. */
function Panes({ onChoose }: { onChoose: () => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-[11.5px] text-faint">Panes</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {ARRANGEMENTS.map(({ command, label, icon: Icon }) => (
          <button
            key={command}
            type="button"
            className="pane-choice"
            onClick={() => {
              onChoose();
              runCommand(command);
            }}
          >
            <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** How the text is laid out and how wide it runs: the leading pane's, and the default for others. */
export function useTextShape() {
  const appearance = useAppearance();
  const lead = useWorkspace((state) => {
    const tab = state.tabs[state.lead];
    return isText(tab) ? tab : null;
  });
  const setText = (change: { layout?: TextLayout; width?: Width }) => {
    appearance.set(change);
    const { lead: id } = useWorkspace.getState();
    useWorkspace.getState().setText(id, {
      ...(change.layout === undefined ? {} : { layout: change.layout }),
      ...(change.width === undefined ? {} : { width: widthOf(change.width) }),
    });
  };
  return {
    layout: lead?.layout ?? appearance.layout,
    width: lead === null ? appearance.width : nameOf(lead.width),
    setText,
  };
}

/** The few choices made while reading; the rest are in the settings (`Settings.tsx`). */
export function AppearanceOptions() {
  const { theme, set } = useAppearance();
  const { layout, width, setText } = useTextShape();
  const compact = useCompact();
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 font-medium text-[11.5px] text-faint">
          {zoomsWindow() ? "Zoom" : "Text size"}
        </legend>
        <ZoomSteps />
      </fieldset>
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
        label="Theme"
        options={THEMES}
        value={theme}
        onChange={(value) => set({ theme: value })}
      />
    </>
  );
}

/** Smaller, larger, and back to where it was: the whole window on a computer, else the text. */
export function ZoomSteps() {
  const { level, set, step } = useZoom();
  const percent = `${Math.round(level * 100)}%`;
  const button =
    "grid h-7 w-11 flex-none place-items-center rounded-md text-muted transition-colors hover:text-ink disabled:opacity-35";
  return (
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
  );
}

export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  /** The option chosen; null when the setting lies between them. */
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-[11.5px] text-faint">{label}</legend>
      <Segments options={options} value={value} onChange={onChange} />
    </fieldset>
  );
}
