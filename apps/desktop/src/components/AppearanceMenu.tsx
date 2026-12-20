import { SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Look, type TextLayout, type Theme, useAppearance, type Width } from "../appearance";

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const LOOKS: { value: Look; label: string }[] = [
  { value: "inset", label: "Inset" },
  { value: "edge", label: "Edge" },
];

const LAYOUTS: { value: TextLayout; label: string }[] = [
  { value: "verses", label: "Verse by verse" },
  { value: "paragraphs", label: "Paragraphs" },
];

const WIDTHS: { value: Width; label: string }[] = [
  { value: "narrow", label: "Narrow" },
  { value: "medium", label: "Medium" },
  { value: "wide", label: "Wide" },
  { value: "full", label: "Full" },
];

export function AppearanceMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const { theme, look, layout, width, set } = useAppearance();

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
        <div className="pop absolute top-9 right-0 flex w-[272px] origin-top-right flex-col gap-3 rounded-xl border border-line-strong bg-raised p-3 shadow-[var(--shadow-pop)]">
          <Choice
            label="Text"
            options={LAYOUTS}
            value={layout}
            onChange={(value) => set({ layout: value })}
          />
          <Choice
            label="Text width"
            options={WIDTHS}
            value={width}
            onChange={(value) => set({ width: value })}
          />
          <Choice
            label="Theme"
            options={THEMES}
            value={theme}
            onChange={(value) => set({ theme: value })}
          />
          <Choice
            label="Window"
            options={LOOKS}
            value={look}
            onChange={(value) => set({ look: value })}
          />
        </div>
      ) : null}
    </div>
  );
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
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
                ? "bg-raised font-medium text-ink shadow-[0_1px_2px_oklch(0_0_0/0.18)]"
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
