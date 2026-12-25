import { ArrowRight, ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { theme as loadTheme } from "../api";
import { excerptKey, useExcerpts } from "../excerpts";
import { type Feeling, sittingOf } from "../explore";
import { chapterBook } from "../navigation";
import { showPlace } from "../places";
import { sectionOf } from "../sections";
import type { Book, ModuleInfo, Reference } from "../types";
import { usePane } from "../workspace/pane";
import { placeOf, referenceName } from "./CommentaryPane";
import { sectionColour, usePaneGoTo } from "./HomePage";
import { excerptOf } from "./PassageList";

/**
 * Five minutes on a theme: a few short passages for how the reader is, one after another on one
 * page in the translation being read, and at their end a way on. Nothing is kept of it.
 */
export function Sitting({
  feeling,
  info,
  books,
  today,
  onBack,
}: {
  feeling: Feeling;
  info: ModuleInfo;
  books: readonly Book[];
  today: string;
  onBack: () => void;
}) {
  const goTo = usePaneGoTo();
  const pane = usePane().id;
  const [best, setBest] = useState<readonly Reference[]>([]);
  useEffect(() => {
    let live = true;
    loadTheme(feeling.topic, info.id).then(
      (found) => live && setBest(found?.best ?? []),
      // Without the theme the page has its head and the ways on.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [feeling.topic, info.id]);
  const passages = useMemo(
    () => sittingOf(best, today).map((to) => ({ to, quoted: excerptOf(to) })),
    [best, today],
  );
  const texts = useExcerpts(
    useMemo(() => passages.map(({ quoted }) => quoted), [passages]),
    info.id,
  );
  // Only what this translation has: a Bible the reader added may be a part of one.
  const shown = passages.filter(({ quoted }) => texts.has(excerptKey(quoted)));
  const last = shown.at(-1)?.to;

  return (
    <article className="sitting" aria-labelledby="sitting-title">
      <header className="place-head">
        {/* Where a page's date stands, so the name stands where every page's does. */}
        <button
          type="button"
          className="home-date caps sitting-back"
          aria-label="Back to Explore"
          onClick={onBack}
        >
          <ChevronLeft size={13} strokeWidth={2.25} aria-hidden="true" />
          Explore
        </button>
        <h1 id="sitting-title" className="place-title">
          When you are {feeling.word}
        </h1>
      </header>
      <ol className="sitting-passages arrive">
        {shown.map(({ to, quoted }) => (
          <li
            key={excerptKey(quoted)}
            className="tint"
            style={sectionColour(sectionOf({ code: to.book }))}
          >
            <h2 className="sitting-name">{referenceName(to, books)}</h2>
            <p className="sitting-words" lang={info.language}>
              {texts.get(excerptKey(quoted))}
            </p>
          </li>
        ))}
      </ol>
      <div className="today-ways sitting-ways">
        {last === undefined ? null : (
          <button type="button" className="today-way" onClick={() => void goTo(placeOf(last))}>
            Read {chapterBook(books, last.book)} {last.chapter}
            <ArrowRight
              className="today-way-arrow"
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        )}
        <button type="button" className="today-way" onClick={() => showPlace("today", pane)}>
          Back to Today
        </button>
      </div>
    </article>
  );
}
