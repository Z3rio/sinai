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
/** The words of Jesus set in red, as in a red-letter Bible, or like the rest of the text. */
export type WordsOfJesus = "red" | "plain";
/**
 * Section headings over the text ("The Baptism of Jesus"), or the text alone. An English
 * translation without headings of its own, as the KJV, shows the Berean Standard Bible's.
 */
export type Headings = "shown" | "hidden";
/** The fine grain over the page and the ground, as of paper, or plain colour. */
export type Grain = "on" | "off";
/**
 * The days in a row, counted with a flame on Today and Stats, or left out. The days read are
 * shown either way: they are what was done, and cannot be lost.
 */
export type DaysInARow = "shown" | "hidden";
/** The moment a chapter marked read is given (components/Finished.tsx), or only its mark. */
export type Moment = "on" | "off";

interface Appearance {
  theme: Theme;
  look: Look;
  layout: TextLayout;
  width: Width;
  wordsOfJesus: WordsOfJesus;
  headings: Headings;
  grain: Grain;
  streak: DaysInARow;
  moment: Moment;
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
  wordsOfJesus: ["red", "plain"],
  headings: ["shown", "hidden"],
  grain: ["on", "off"],
  streak: ["shown", "hidden"],
  moment: ["on", "off"],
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
    wordsOfJesus: pick("wordsOfJesus", stored.wordsOfJesus),
    headings: pick("headings", stored.headings),
    grain: pick("grain", stored.grain),
    streak: pick("streak", stored.streak),
    moment: pick("moment", stored.moment),
  };
}

/** Puts the choices on the page, where the style sheets read them. */
export function applyAppearance({ theme, look, width, wordsOfJesus, grain }: Appearance): void {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  root.dataset.look = look;
  root.dataset.width = width;
  root.dataset.wordsOfJesus = wordsOfJesus;
  root.dataset.grain = grain;
}

export const useAppearance = create<AppearanceState>()((set, get) => ({
  ...saved(),
  set(change) {
    set(change);
    const { theme, look, layout, width, wordsOfJesus, headings, grain, streak, moment } = get();
    const appearance = {
      theme,
      look,
      layout,
      width,
      wordsOfJesus,
      headings,
      grain,
      streak,
      moment,
    };
    applyAppearance(appearance);
    remember("appearance", appearance);
  },
}));

/** Whether the days in a row are counted where the reader sees them. */
export const useCountsDays = (): boolean => useAppearance((state) => state.streak) === "shown";
