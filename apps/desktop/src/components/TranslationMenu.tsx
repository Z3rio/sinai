import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useReader } from "../store";
import type { ModuleInfo } from "../types";
import { usePane } from "../workspace/pane";

/** Language names in their own language, for the few the app is likely to carry. */
const LANGUAGES: Record<string, string> = { en: "English", sv: "Svenska" };

/**
 * The translation being read, in the top bar. With more than one translation it opens a list
 * to switch between them; with one, it is a plain label.
 */
export function TranslationMenu({
  info,
  modules,
}: {
  info: ModuleInfo;
  modules: readonly ModuleInfo[];
}) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const chooseTranslation = useReader((state) => state.chooseTranslation);
  // In the workspace, the translation of the pane the menu is in.
  const pane = usePane().id;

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

  if (modules.length < 2) {
    return (
      <span title={info.name} className="mr-2 font-medium text-[12px] text-faint">
        {info.abbreviation}
      </span>
    );
  }

  return (
    <div ref={menu} className="relative mr-1">
      <button
        type="button"
        title={info.name}
        aria-label={`Translation: ${info.name}`}
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
        className="translation-button"
      >
        {info.abbreviation}
        <ChevronDown size={12} strokeWidth={2} aria-hidden="true" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 flex w-[248px] origin-top-right flex-col gap-0.5 rounded-xl border border-line-strong bg-raised p-1.5 shadow-[var(--shadow-pop)]">
          <p className="px-2 pt-1 pb-1.5 font-medium text-[11.5px] text-faint">Translation</p>
          {modules.map((module) => {
            const chosen = module.id === info.id;
            return (
              <button
                key={module.id}
                type="button"
                aria-pressed={chosen}
                lang={module.language}
                onClick={() => {
                  setOpen(false);
                  void chooseTranslation(module.id, pane);
                }}
                className="translation-row"
              >
                <span className="flex min-w-0 flex-col items-start">
                  <span className="truncate text-[13px] text-ink">{module.name}</span>
                  <span className="text-[11.5px] text-faint">
                    {module.abbreviation} · {LANGUAGES[module.language] ?? module.language}
                  </span>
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
      ) : null}
    </div>
  );
}
