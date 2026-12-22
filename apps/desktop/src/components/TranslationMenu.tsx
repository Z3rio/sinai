import { open as pickFile } from "@tauri-apps/plugin-dialog";
import { Check, ChevronDown, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { canAddBibles, errorMessage } from "../api";
import { useReader } from "../store";
import type { ModuleInfo } from "../types";
import { usePane } from "../workspace/pane";

/** Language names in their own language, for the few the app is likely to carry. */
const LANGUAGES: Record<string, string> = { en: "English", sv: "Svenska" };

/** The files a Bible can be added from: e-Sword Bibles, and SWORD modules in their zip. */
const BIBLE_FILES = [
  { name: "e-Sword Bible or SWORD module", extensions: ["bblx", "bbli", "zip"] },
];

/** What adding a Bible is doing: nothing, importing a file, or what went wrong. */
type Adding =
  { status: "idle" } | { status: "busy"; file: string } | { status: "error"; message: string };

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

function languageName(code: string): string | null {
  // `und`: the file did not say, and the text did not make it plain.
  if (code === "und") return null;
  return LANGUAGES[code] ?? code;
}

/**
 * The translation being read, in the top bar. It opens a list to switch between translations
 * and, on the desktop, to add a Bible from a file; with one translation and nothing to add, it
 * is a plain label.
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
  const busy = useRef(false);
  // In the workspace, the translation of the pane the menu is in.
  const pane = usePane().id;

  useEffect(() => {
    if (!open) return;
    // While a Bible is being added the menu stays, to show how it went.
    const close = () => {
      if (!busy.current) setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (modules.length < 2 && !canAddBibles()) {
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
        onClick={() => {
          if (open && busy.current) return;
          setOpen((was) => !was);
        }}
        className="translation-button"
      >
        {info.abbreviation}
        <ChevronDown size={12} strokeWidth={2} aria-hidden="true" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 flex w-[248px] origin-top-right flex-col gap-0.5 rounded-xl border border-line-strong bg-raised p-1.5 shadow-[var(--shadow-pop)]">
          <p className="px-2 pt-1 pb-1.5 font-medium text-[11.5px] text-faint">Translation</p>
          <TranslationList
            info={info}
            modules={modules}
            pane={pane}
            busy={busy}
            onChosen={() => setOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}

/** The translations there are, to read one, and on the desktop to add one or remove one added. */
export function TranslationList({
  info,
  modules,
  pane,
  busy,
  onChosen,
}: {
  info: ModuleInfo;
  modules: readonly ModuleInfo[];
  /** The text pane whose translation this is. */
  pane: string;
  /** Set while a Bible is being added. */
  busy?: RefObject<boolean>;
  onChosen?: () => void;
}) {
  const [adding, setAdding] = useState<Adding>({ status: "idle" });
  const [confirming, setConfirming] = useState<string | null>(null);
  const own = useRef(false);
  const working = busy ?? own;
  const chooseTranslation = useReader((state) => state.chooseTranslation);
  const addTranslation = useReader((state) => state.addTranslation);
  const removeTranslation = useReader((state) => state.removeTranslation);
  const canAdd = canAddBibles();

  const addFromFile = async () => {
    if (working.current) return;
    let picked: string | null;
    try {
      picked = await pickFile({ title: "Add a Bible", multiple: false, filters: BIBLE_FILES });
    } catch (error) {
      setAdding({ status: "error", message: errorMessage(error) });
      return;
    }
    if (picked === null) return;
    working.current = true;
    setAdding({ status: "busy", file: fileName(picked) });
    try {
      await addTranslation(picked);
      setAdding({ status: "idle" });
      onChosen?.();
    } catch (error) {
      setAdding({ status: "error", message: errorMessage(error) });
    } finally {
      working.current = false;
    }
  };

  const remove = async (id: string) => {
    setConfirming(null);
    try {
      await removeTranslation(id);
    } catch (error) {
      setAdding({ status: "error", message: errorMessage(error) });
    }
  };

  return (
    <>
      {modules.map((module) => {
        const chosen = module.id === info.id;
        const language = languageName(module.language);
        const asking = confirming === module.id;
        return (
          <div key={module.id} className="translation-item">
            <button
              type="button"
              aria-pressed={chosen}
              lang={module.language === "und" ? undefined : module.language}
              onClick={() => {
                onChosen?.();
                void chooseTranslation(module.id, pane);
              }}
              className="translation-row w-full"
            >
              <span className="flex min-w-0 flex-col items-start">
                <span className="max-w-full truncate text-[13px] text-ink">{module.name}</span>
                <span className="text-[11.5px] text-faint">
                  {module.abbreviation}
                  {language === null ? null : ` · ${language}`}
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
            {module.added === true && canAdd ? (
              <button
                type="button"
                aria-label={asking ? `Remove ${module.name}?` : `Remove ${module.name}`}
                title={asking ? undefined : "Remove this Bible"}
                data-asking={asking}
                className="translation-remove"
                onBlur={() => setConfirming(null)}
                onClick={() => {
                  if (asking) void remove(module.id);
                  else setConfirming(module.id);
                }}
              >
                <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                {asking ? "Remove?" : null}
              </button>
            ) : null}
          </div>
        );
      })}
      {canAdd ? (
        <>
          <div className="translation-rule" />
          <button
            type="button"
            className="translation-add"
            disabled={adding.status === "busy"}
            onClick={() => void addFromFile()}
          >
            {adding.status === "busy" ? (
              <LoaderCircle
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="animate-spin"
              />
            ) : (
              <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span aria-live="polite" className="truncate">
              {adding.status === "busy" ? `Adding ${adding.file}…` : "Add a Bible…"}
            </span>
          </button>
          {adding.status === "error" ? (
            <p role="alert" className="px-2 pt-0.5 pb-1 text-[12px] text-muted leading-snug">
              {adding.message}
            </p>
          ) : null}
        </>
      ) : null}
    </>
  );
}
