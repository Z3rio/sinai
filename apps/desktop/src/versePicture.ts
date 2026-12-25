import { printOf } from "./components/Print";
import { MARK_FACES } from "./components/SinaiMark";
import { sectionOf } from "./sections";
import { smallCapitals } from "./text";
import type { Verse } from "./types";

/**
 * Verses as a picture to keep or send on, drawn on this device: the words in the serif, the
 * book's block print in the colour of its part of the Bible, the reference and the translation.
 * Verses too long to stand beside a print get the chapter's number, large, behind them instead.
 */
export type PictureLook = "paper" | "night" | "ink";

export const PICTURE_LOOKS: readonly { value: PictureLook; label: string }[] = [
  { value: "paper", label: "Paper" },
  { value: "night", label: "Night" },
  { value: "ink", label: "Ink" },
];

/** What a picture shows. */
export interface Pictured {
  book: string;
  chapter: number;
  reference: string;
  translation: string;
  verses: readonly Verse[];
}

/** Four to five, the tallest a picture is shown whole at in most places it is sent. */
export const PICTURE = { width: 1080, height: 1350 };
export const MARGIN = 88;
export const COLUMN = PICTURE.width - 2 * MARGIN;
const LEADING = 1.34;
/** The sizes the words may have, largest first: beside a print, and without one. */
const BESIDE = [92, 82, 74, 66, 59, 52, 46];
const ALONE = [...BESIDE, 41, 36, 32, 28];

/** A stretch of a word set in one hand: `Lord` and `,` are two in one word. */
interface Piece {
  text: string;
  italic: boolean;
  capitals: boolean;
}
export type Word = Piece[];

/** The words of verses, without their headings and notes. */
export function wordsOf(verses: readonly Verse[]): Word[] {
  const words: Word[] = [];
  for (const { nodes } of verses) {
    let word: Word | null = null;
    for (const node of nodes) {
      if ("note" in node) continue;
      if (!("text" in node) || "heading" in node) {
        word = null;
        continue;
      }
      const marks = node.marks ?? [];
      const capitals = marks.includes("divine_name");
      const italic = marks.some((mark) => ["added", "foreign", "italic"].includes(mark));
      for (const part of node.text.split(/(\s+)/)) {
        if (part.trim() === "") {
          if (part !== "") word = null;
          continue;
        }
        if (word === null) {
          word = [];
          words.push(word);
        }
        word.push({ text: capitals ? smallCapitals(part) : part, italic, capitals });
      }
    }
  }
  return words;
}

/** Words set in lines no wider than `width`, and as even as they can be, the last one too. */
export function linesOf(
  words: readonly Word[],
  width: number,
  space: number,
  measure: (word: Word) => number,
): Word[][] {
  const widths = words.map(measure);
  /** From each word on: how uneven the best lines are, and the word after the first of them. */
  const best = [...words, null].map(() => ({ uneven: 0, next: words.length }));
  for (let from = words.length - 1; from >= 0; from--) {
    let least = { uneven: Number.POSITIVE_INFINITY, next: words.length };
    let room = width + space;
    for (let next = from + 1; next <= words.length; next++) {
      room -= space + (widths[next - 1] ?? 0);
      // A word too wide for any line still has one to itself.
      if (room < 0 && next > from + 1) break;
      const uneven = room ** 2 + (best[next]?.uneven ?? 0);
      if (uneven < least.uneven) least = { uneven, next };
    }
    best[from] = least;
  }
  const lines: Word[][] = [];
  for (let from = 0; from < words.length; ) {
    const next = best[from]?.next ?? words.length;
    lines.push(words.slice(from, next));
    from = next;
  }
  return lines;
}

export const SERIF = '"Literata Variable", Georgia, serif';
export const SANS = '"Inter Variable", system-ui, sans-serif';
const fontOf = (piece: Pick<Piece, "italic" | "capitals">, size: number) =>
  `${piece.italic ? "italic " : ""}${piece.capitals ? "small-caps " : ""}400 ${size}px ${SERIF}`;

export const tone = (light: number, chroma: number, hue: number, alpha = 1) =>
  `oklch(${light} ${chroma} ${hue} / ${alpha})`;

/** The colours of a look for a book: as the app's own paper, dark paper and deep fill. */
export function coloursOf(look: PictureLook, book: string) {
  const { hue, chroma } = sectionOf({ code: book });
  const cream = tone(0.965, 0.008, 85);
  switch (look) {
    case "paper":
      return {
        paper: tone(0.958, 0.008, 85),
        ink: tone(0.2, 0.008, 85),
        quiet: tone(0.43, 0.012, 85),
        reference: tone(0.45, chroma, hue),
        shadow: tone(0.45, chroma, hue),
        number: tone(0.9, chroma * 0.28, hue),
        print: [tone(0.33, chroma * 0.9, hue), tone(0.55, chroma * 1.15, hue - 14)],
      } as const;
    case "night":
      return {
        paper: tone(0.19, 0.006, 85),
        ink: tone(0.93, 0.008, 85),
        quiet: tone(0.74, 0.01, 85),
        reference: tone(0.8, chroma, hue),
        shadow: tone(0.8, chroma, hue),
        number: tone(0.27, chroma * 0.35, hue),
        print: [tone(0.86, chroma * 0.7, hue - 14), tone(0.64, chroma, hue)],
      } as const;
    case "ink":
      return {
        paper: tone(0.34, chroma * 0.82, hue),
        ink: cream,
        quiet: tone(0.965, 0.008, 85, 0.72),
        reference: cream,
        shadow: tone(0.72, chroma * 0.9, hue),
        number: tone(0.42, chroma * 0.85, hue),
        print: [tone(0.86, chroma * 0.55, hue), tone(0.86, chroma * 0.55, hue)],
      } as const;
  }
}

/** Where the print and the words go in a look; the words' foot is where their room ends. */
const PLACES = {
  above: { print: { x: 58, y: 74, width: 964, height: 463 }, top: 599, foot: 1134 },
  below: { print: { x: -20, y: 562, width: 1120, height: 538 }, top: MARGIN, foot: 548 },
};
/** Without a print the words stand at the foot, over the reference. */
const ALONE_FOOT = 1114;

/** Fetches what a picture is drawn with: the typefaces for its words, and the book's print. */
export async function readyPicture({ book, reference, verses }: Pictured, look: PictureLook) {
  const words = wordsOf(verses);
  const letters = words.flatMap((word) => word.map((piece) => piece.text)).join("");
  const url = printOf(book, look !== "paper");
  const print = url === undefined ? null : new Image();
  if (print !== null && url !== undefined) print.src = url;
  await Promise.all([
    document.fonts.load(`400 50px ${SERIF}`, letters),
    document.fonts.load(`italic 400 50px ${SERIF}`, letters),
    document.fonts.load(`600 40px ${SERIF}`, reference),
    document.fonts.load(`500 23px ${SANS}`),
    // Without its print, a picture is only plainer.
    print?.decode().catch(() => {}),
  ]);
  return { words, print: print !== null && print.naturalWidth > 0 ? print : null };
}

/** Draws a picture made ready. False when the words are too many for one, and nothing is drawn. */
export function drawPicture(
  context: CanvasRenderingContext2D,
  { book, chapter, reference, translation }: Pictured,
  look: PictureLook,
  { words, print }: Awaited<ReturnType<typeof readyPicture>>,
  grain: boolean,
): boolean {
  const { width, height } = PICTURE;
  const colours = coloursOf(look, book);

  const set = (sizes: readonly number[], room: number) => {
    for (const size of sizes) {
      const measure = (word: Word) =>
        word.reduce((sum, piece) => {
          context.font = fontOf(piece, size);
          return sum + context.measureText(piece.text).width;
        }, 0);
      const space = measure([{ text: " ", italic: false, capitals: false }]);
      const lines = linesOf(words, COLUMN, space, measure);
      if (lines.length * size * LEADING <= room) return { size, lines, space };
    }
    return null;
  };
  const place = look === "ink" ? PLACES.below : PLACES.above;
  const beside = print === null ? null : set(BESIDE, place.foot - place.top);
  const text = beside ?? set(ALONE, ALONE_FOOT - MARGIN);
  if (text === null) return false;

  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  context.fillStyle = colours.paper;
  context.fillRect(0, 0, width, height);

  if (print !== null && beside !== null) {
    const at = place.print;
    context.drawImage(inked(print, at.width, at.height, colours.print), at.x, at.y);
  } else {
    const number = String(chapter);
    context.fillStyle = colours.number;
    context.font = `500 760px ${SERIF}`;
    const size = Math.min(760, (760 * (width - 100)) / context.measureText(number).width);
    context.font = `500 ${size}px ${SERIF}`;
    context.fillText(number, 52, 556);
  }

  const { size, lines, space } = text;
  const top = beside === null ? ALONE_FOOT - lines.length * size * LEADING : place.top;
  context.fillStyle = colours.ink;
  for (const [row, line] of lines.entries()) {
    let x = MARGIN;
    for (const word of line) {
      for (const piece of word) {
        context.font = fontOf(piece, size);
        context.fillText(piece.text, x, top + row * size * LEADING + size * 1.02);
        x += context.measureText(piece.text).width;
      }
      x += space;
    }
  }

  context.font = `600 40px ${SERIF}`;
  context.fillStyle = colours.reference;
  context.fillText(reference, MARGIN, 1214, COLUMN - 120);
  context.font = `500 23px ${SANS}`;
  context.fillStyle = colours.quiet;
  context.fillText(translation, MARGIN, 1254, COLUMN - 120);

  signPicture(context, look, colours, grain);
  return true;
}

/** What every picture ends with: the mark at the foot, and the paper's tooth over it all. */
export function signPicture(
  context: CanvasRenderingContext2D,
  look: PictureLook,
  colours: Pick<ReturnType<typeof coloursOf>, "ink" | "shadow">,
  grain: boolean,
) {
  const { width, height } = PICTURE;
  context.save();
  context.translate(width - MARGIN - 76, 1254 - 40);
  context.scale(0.76, 0.76);
  context.fillStyle = colours.ink;
  context.fill(new Path2D(MARK_FACES.light));
  context.fillStyle = colours.shadow;
  context.fill(new Path2D(MARK_FACES.shadow));
  context.restore();

  if (grain) {
    const pattern = context.createPattern(toothOf(look === "paper" ? 0 : 255), "repeat");
    if (pattern !== null) {
      context.fillStyle = pattern;
      context.fillRect(0, 0, width, height);
    }
  }
}

/** A book's print on the deep colour of its part of the Bible, square, as the address of a PNG. */
export async function coverOf(book: string): Promise<string | null> {
  const url = printOf(book, true);
  if (url === undefined) return null;
  const print = new Image();
  print.src = url;
  await print.decode();
  const size = 512;
  const canvas = canvasOf(size, size);
  const context = canvas.getContext("2d");
  if (context === null) return null;
  const { paper, print: ink } = coloursOf("ink", book);
  context.fillStyle = paper;
  context.fillRect(0, 0, size, size);
  const { width, height } = PLACES.below.print;
  const tall = (size * height) / width;
  context.drawImage(inked(print, size, tall, ink), 0, (size - tall) / 2);
  return canvas.toDataURL("image/png");
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A print's mask in its colours, from the head to the foot. */
function inked(
  mask: HTMLImageElement,
  width: number,
  height: number,
  [head, foot]: readonly [string, string],
) {
  const canvas = canvasOf(width, height);
  const context = canvas.getContext("2d");
  if (context === null) return canvas;
  context.drawImage(mask, 0, 0, width, height);
  context.globalCompositeOperation = "source-in";
  const shade = context.createLinearGradient(0, height * 0.22, width * 0.07, height);
  shade.addColorStop(0, head);
  shade.addColorStop(1, foot);
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
  return canvas;
}

/** The paper's tooth, as the app's own grain: specks of black or of white, kept once made. */
const teeth = new Map<number, HTMLCanvasElement>();
function toothOf(shade: 0 | 255): HTMLCanvasElement {
  const kept = teeth.get(shade);
  if (kept !== undefined) return kept;
  const size = 256;
  const canvas = canvasOf(size, size);
  const context = canvas.getContext("2d");
  if (context !== null) {
    const specks = context.createImageData(size, size);
    for (let at = 0; at < specks.data.length; at += 4) {
      specks.data.fill(shade, at, at + 3);
      specks.data[at + 3] = Math.random() * (shade === 0 ? 34 : 20);
    }
    context.putImageData(specks, 0, 0);
  }
  teeth.set(shade, canvas);
  return canvas;
}

/** A name for the picture's file that every system takes: `Psalm-23.1-2.png`. */
export const pictureName = (reference: string) =>
  `${reference
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll(":", ".")
    .replace(/[^A-Za-z0-9.]+/g, "-")
    .replace(/^-|-$/g, "")}.png`;
