// What the reader is told about a chapter above its first verse: the guide written for Sinai
// when there is one, otherwise, with an English translation, a commentary's short outline. The
// block can be folded away, and stays as the reader leaves it.

import { useEffect, useState } from "react";
import { create } from "zustand";
import { chapterGuide, commentaryOutline } from "./api";
import { recall, remember } from "./remember";
import type { ChapterGuide, ChapterOutline, ContentNode, Reference, TextNode } from "./types";

/** The commentary whose outlines stand in where no guide has been written. */
export const OUTLINE_FROM = "mhcc";

/** How long the text waits for what is said about it, before it is shown without it. */
const WAIT = 400;

export type About =
  { kind: "guide"; guide: ChapterGuide } | { kind: "outline"; outline: ChapterOutline };

/** The language of a BCP 47 tag, without its region or script: `sv-FI` is `sv`. */
export function languageOf(tag: string): string {
  return (tag.split(/[-_]/)[0] ?? "").toLowerCase();
}

/**
 * Whether a translation in `language` is shown a commentary's outline where there is no guide.
 * The outlines are in English. Swedish 1917 prints its own summary at the head of each chapter,
 * so a second one there would only repeat it.
 */
export function takesOutline(language: string): boolean {
  const base = languageOf(language);
  return base === "en" || base === "und";
}

/** The calls `loadAbout` makes; tests stand in their own. */
export interface AboutSources {
  chapterGuide: typeof chapterGuide;
  commentaryOutline: typeof commentaryOutline;
}

const FROM_THE_APP: AboutSources = { chapterGuide, commentaryOutline };

/** What there is to say about a chapter of a translation in `language`, or null for nothing. */
export async function loadAbout(
  book: string,
  chapter: number,
  language: string,
  sources: AboutSources = FROM_THE_APP,
): Promise<About | null> {
  const guide = await sources.chapterGuide(book, chapter, language).catch(() => null);
  if (guide != null && guide.nodes.length > 0) return { kind: "guide", guide };
  if (!takesOutline(language)) return null;
  const outline = await sources.commentaryOutline(OUTLINE_FROM, book, chapter).catch(() => null);
  return outline != null && outline.parts.length > 0 ? { kind: "outline", outline } : null;
}

/** What has been found for each chapter, by language, book and chapter. It never changes. */
const found = new Map<string, About | null>();

/** Forgets what has been found. For tests. */
export function forgetAbouts(): void {
  found.clear();
}

/**
 * What there is to say about a chapter: undefined while it is being found (briefly; the text
 * waits for it so that it never jumps down under the block), then the block's content or null.
 */
export function useChapterAbout(
  book: string,
  chapter: number,
  language: string,
): About | null | undefined {
  const key = `${language} ${book} ${chapter}`;
  const [loaded, setLoaded] = useState<{ key: string; about: About | null } | null>(null);

  useEffect(() => {
    if (found.has(key)) return;
    let live = true;
    // A slow answer must not hold the text back; the block then comes when it is ready.
    const late = window.setTimeout(() => {
      if (live) setLoaded((now) => (now?.key === key ? now : { key, about: null }));
    }, WAIT);
    void loadAbout(book, chapter, language).then((about) => {
      found.set(key, about);
      if (live) setLoaded({ key, about });
    });
    return () => {
      live = false;
      window.clearTimeout(late);
    };
  }, [key, book, chapter, language]);

  if (found.has(key)) return found.get(key) ?? null;
  return loaded?.key === key ? loaded.about : undefined;
}

/** Whether the block is open. A new reader finds it open; folded, it stays folded. */
export const useAboutOpen = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: recall<boolean>("chapter-about") ?? true,
  setOpen: (open) => {
    remember("chapter-about", open);
    set({ open });
  },
}));

/** Whether the listening view says what happens and what is said in plain words. */
export const usePlainWords = create<{ on: boolean; setOn: (on: boolean) => void }>((set) => ({
  on: recall<boolean>("plain-words") ?? true,
  setOn: (on) => {
    remember("plain-words", on);
    set({ on });
  },
}));

/** A piece of a guide as it is laid out. */
export type GuideBlock =
  /** The chapter's central point: the guide's first paragraph, before any heading. */
  | { kind: "point"; content: TextNode[] }
  | { kind: "heading"; text: string }
  /** One step through the chapter: the verses, then what happens in them. */
  | { kind: "step"; reference: Reference; label: string; content: TextNode[] }
  | { kind: "paragraph"; content: TextNode[] };

/**
 * A guide's nodes as blocks: its first paragraph is the point, a paragraph that opens with a
 * reference is a step, and the rest are headings and paragraphs. Footnotes are left out.
 */
export function guideBlocks(nodes: readonly ContentNode[]): GuideBlock[] {
  const blocks: GuideBlock[] = [];
  let paragraph: TextNode[] = [];
  let headed = false;
  const close = () => {
    const content = paragraph;
    paragraph = [];
    if (content.length === 0) return;
    const [first, ...rest] = content;
    if (first?.reference !== undefined && rest.length > 0) {
      const [next, ...after] = rest;
      const trimmed = next === undefined ? [] : [{ ...next, text: next.text.trimStart() }];
      blocks.push({
        kind: "step",
        reference: first.reference,
        label: first.text,
        content: [...trimmed, ...after],
      });
    } else if (!headed && blocks.length === 0) {
      blocks.push({ kind: "point", content });
    } else {
      blocks.push({ kind: "paragraph", content });
    }
  };
  for (const node of nodes) {
    if ("heading" in node) {
      close();
      headed = true;
      blocks.push({ kind: "heading", text: node.text });
    } else if ("break" in node) {
      close();
    } else if ("text" in node) {
      paragraph.push(node);
    }
  }
  close();
  return blocks;
}

/** The point of a guide in plain words, to show beside the folded block. */
export function pointOf(blocks: readonly GuideBlock[]): string | null {
  const point = blocks.find((block) => block.kind === "point");
  return point === undefined || point.kind !== "point" ? null : plain(point.content);
}

/** What happens at `verse`, in a sentence or two: the part of the chapter it is in, or the point. */
export function happeningAt(about: About, verse: number): string | null {
  const blocks = about.kind === "guide" ? guideBlocks(about.guide.nodes) : [];
  const parts =
    about.kind === "guide"
      ? blocks.flatMap((block) =>
          block.kind === "step"
            ? [{ from: block.reference.verse ?? 1, text: plain(block.content) }]
            : [],
        )
      : about.outline.parts.map((part) => ({ from: part.verse ?? 1, text: part.text }));
  const begun = parts.filter(({ from }) => from <= verse);
  return begun[begun.length - 1]?.text ?? pointOf(blocks);
}

const plain = (content: readonly TextNode[]) =>
  content
    .map((node) => node.text)
    .join("")
    .trim();

/** `1–20`, or `8` for one verse. */
export function versesLabel(from: number, to: number | null): string {
  return to === null || to === from ? `${from}` : `${from}\u2013${to}`;
}
