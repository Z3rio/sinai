import { create } from "zustand";
import { recall, remember } from "./remember";

export type Theme = "system" | "light" | "dark";
/**
 * How the window is put together. `inset` floats the page as a card on a ground tinted by
 * the part of the Bible being read; `edge` keeps flat panes divided by hairlines.
 */
export type Look = "inset" | "edge";
/** Scripture as one verse to a line, or flowing in paragraphs as in a printed book. */
export type TextLayout = "verses" | "paragraphs";
/** How wide the column of text may grow. */
export type Width = "narrow" | "medium" | "wide" | "full";

interface Appearance {
  theme: Theme;
  look: Look;
  layout: TextLayout;
  width: Width;
}

interface AppearanceState extends Appearance {
  set: (change: Partial<Appearance>) => void;
}

/** Every choice with its options. The first option of each is the default. */
const OPTIONS: { [K in keyof Appearance]: readonly Appearance[K][] } = {
  theme: ["system", "light", "dark"],
  look: ["inset", "edge"],
  layout: ["verses", "paragraphs"],
  width: ["medium", "narrow", "wide", "full"],
};

function pick<K extends keyof Appearance>(name: K, stored: unknown): Appearance[K] {
  const options: readonly Appearance[K][] = OPTIONS[name];
  return options.find((option) => option === stored) ?? (options[0] as Appearance[K]);
}

function saved(): Appearance {
  const stored = recall<Partial<Record<keyof Appearance, unknown>>>("appearance") ?? {};
  return {
    theme: pick("theme", stored.theme),
    look: pick("look", stored.look),
    layout: pick("layout", stored.layout),
    width: pick("width", stored.width),
  };
}

/** Puts the choices on the page, where the style sheets read them. */
export function applyAppearance({ theme, look, width }: Appearance): void {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  root.dataset.look = look;
  root.dataset.width = width;
}

export const useAppearance = create<AppearanceState>()((set, get) => ({
  ...saved(),
  set(change) {
    set(change);
    const { theme, look, layout, width } = get();
    applyAppearance({ theme, look, layout, width });
    remember("appearance", { theme, look, layout, width });
  },
}));
