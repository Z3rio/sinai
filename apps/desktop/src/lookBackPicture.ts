import { sectionOf } from "./sections";
import { type DayCount, type LookBack, levelOf, periodName, weekdayOf } from "./stats";
import { restOf } from "./streak";
import {
  COLUMN,
  coloursOf,
  MARGIN,
  PICTURE,
  type PictureLook,
  SANS,
  SERIF,
  signPicture,
  tone,
} from "./versePicture";

/**
 * A month or a year of reading as a picture to keep or send on, in the looks of a verse's
 * picture: what it is of, its figures set large, and a square for each of its days, the darker
 * the more was read. Only what there is some of is on it.
 */
export interface Looked {
  back: LookBack;
  /** The book whose part of the Bible colours it. */
  book: string;
  /** The name of the book read most in, where one leads. */
  most: string | null;
}

/** Where a year's squares end, over the mark, and a month's, beside it on the line it stands on. */
const FOOT = { year: 1150, month: 1254 };
/** A figure: its number, and under it what it counts. */
const FIGURE = { height: 176, value: 104, label: 148 };

const months = new Intl.DateTimeFormat("en-GB", { month: "short" });
const count = new Intl.NumberFormat("en-GB");

/** A day's shades as on Stats: none, then lighter to darker; on dark paper more is brighter. */
function heatOf(look: PictureLook, book: string): readonly string[] {
  const { hue, chroma } = sectionOf({ code: book });
  switch (look) {
    case "paper":
      return [
        tone(0.9, 0.008, 85),
        tone(0.71, chroma * 0.8, hue),
        tone(0.61, chroma, hue),
        tone(0.51, chroma, hue),
        tone(0.41, chroma, hue),
      ];
    case "night":
      return [
        tone(0.27, 0.006, 85),
        tone(0.44, chroma * 0.8, hue),
        tone(0.56, chroma, hue),
        tone(0.68, chroma, hue),
        tone(0.8, chroma, hue),
      ];
    case "ink":
      return [
        tone(0.41, chroma * 0.8, hue),
        tone(0.53, chroma * 0.8, hue),
        tone(0.65, chroma * 0.7, hue),
        tone(0.77, chroma * 0.55, hue),
        tone(0.9, chroma * 0.35, hue),
      ];
  }
}

/** What stands on the picture as figures: only what there is some of. */
export function figuresOf({ chapters, read, books, row, rest }: LookBack): [string, string][] {
  const figures: [string, string][] = [
    [count.format(chapters), chapters === 1 ? "chapter read" : "chapters read"],
    [count.format(read), read === 1 ? "day of reading" : "days of reading"],
  ];
  if (books > 0)
    figures.push([count.format(books), books === 1 ? "book finished" : "books finished"]);
  if (row > 1) figures.push([count.format(row), `days in a row${restOf(rest)}`]);
  return figures;
}

/** Fetches the typefaces a look back is drawn with. */
export async function readyLookBack() {
  await Promise.all([
    document.fonts.load(`500 190px ${SERIF}`),
    document.fonts.load(`400 110px ${SERIF}`),
    document.fonts.load(`600 24px ${SANS}`),
    document.fonts.load(`500 26px ${SANS}`),
  ]);
}

export function drawLookBack(
  context: CanvasRenderingContext2D,
  { back, book, most }: Looked,
  look: PictureLook,
  grain: boolean,
): boolean {
  const { width, height } = PICTURE;
  const colours = coloursOf(look, book);
  const year = back.period.kind === "year";

  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  context.fillStyle = colours.paper;
  context.fillRect(0, 0, width, height);

  context.font = `600 24px ${SANS}`;
  context.fillStyle = colours.quiet;
  context.letterSpacing = "3px";
  context.fillText(year ? "A YEAR OF READING" : "A MONTH OF READING", MARGIN, 124);
  context.letterSpacing = "0px";

  context.fillStyle = colours.ink;
  context.font = `500 ${year ? 196 : 108}px ${SERIF}`;
  context.fillText(periodName(back.period), MARGIN - (year ? 10 : 5), year ? 304 : 256, COLUMN);

  const figures = figuresOf(back);
  for (const [at, [value, label]] of figures.entries()) {
    const x = MARGIN + (at % 2) * (COLUMN / 2);
    const top = 372 + Math.floor(at / 2) * FIGURE.height;
    context.font = `400 112px ${SERIF}`;
    context.fillStyle = colours.ink;
    context.fillText(value, x - 4, top + FIGURE.value);
    context.font = `500 26px ${SANS}`;
    context.fillStyle = colours.quiet;
    context.fillText(label, x, top + FIGURE.label);
  }

  if (most !== null && back.most !== null) {
    const y = 372 + Math.ceil(figures.length / 2) * FIGURE.height + 56;
    context.font = `400 38px ${SERIF}`;
    context.fillStyle = colours.quiet;
    context.fillText("Most in ", MARGIN, y);
    const x = MARGIN + context.measureText("Most in ").width;
    context.fillStyle = colours.ink;
    context.fillText(most, x, y);
    context.fillStyle = colours.quiet;
    context.fillText(
      `, ${count.format(back.most.chapters)} ${back.most.chapters === 1 ? "chapter" : "chapters"}`,
      x + context.measureText(most).width,
      y,
    );
  }

  const heat = heatOf(look, book);
  const square = (day: DayCount, x: number, y: number, size: number, radius: number) => {
    context.fillStyle = heat[levelOf(day.count)] ?? colours.quiet;
    context.beginPath();
    // An older web view draws them square.
    if (typeof context.roundRect === "function") context.roundRect(x, y, size, size, radius);
    else context.rect(x, y, size, size);
    context.fill();
  };
  context.font = `500 20px ${SANS}`;
  if (year) {
    // A row a month, a square a day.
    const names = 64;
    const step = (COLUMN - names) / 31;
    const rows = Number(back.days.at(-1)?.date.slice(5, 7) ?? 1);
    const top = FOOT.year - rows * step;
    for (const day of back.days) {
      const row = Number(day.date.slice(5, 7)) - 1;
      const y = top + row * step;
      if (day.date.endsWith("-01")) {
        context.fillStyle = colours.quiet;
        context.fillText(months.format(new Date(`${day.date}T12:00`)), MARGIN, y + step * 0.68);
      }
      square(day, MARGIN + names + (Number(day.date.slice(8, 10)) - 1) * step, y, step - 4, 4);
    }
  } else {
    // The month as a calendar: a week a row, from Monday.
    const step = 64;
    const first = weekdayOf(back.period.from);
    const rows = Math.ceil((first + back.days.length) / 7);
    const top = FOOT.month - rows * step + 8;
    context.fillStyle = colours.quiet;
    context.textAlign = "center";
    for (const [at, letter] of ["M", "T", "W", "T", "F", "S", "S"].entries()) {
      context.fillText(letter, MARGIN + at * step + (step - 8) / 2, top - 16);
    }
    context.textAlign = "left";
    for (const [at, day] of back.days.entries()) {
      const place = first + at;
      square(day, MARGIN + (place % 7) * step, top + Math.floor(place / 7) * step, step - 8, 6);
    }
  }

  signPicture(context, look, colours, grain);
  return true;
}
