import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { commentaryChapter, errorMessage, listCommentaries } from "../api";
import { MARK_CLASS } from "../marks";
import { scrollBehaviour } from "../motion";
import { bookName, chapterBook } from "../navigation";
import { recall, remember } from "../remember";
import type {
  Book,
  CommentaryEntry,
  ContentNode,
  ModuleInfo,
  Place,
  Reference,
  TextNode,
} from "../types";

/** The commentary offered first, when the reader has not chosen one: short and on every book. */
const FIRST_CHOICE = "mhcc";

export interface CommentaryPaneProps {
  /**
   * The place to follow: the chapter being read, and the verse being read in it, if any. The
   * commentaries number verses as the KJV does; a translation numbered otherwise (Swedish 1917
   * in a few places) is followed by the same numbers.
   */
  place: Place;
  /** Goes to a passage: called when a reference in an entry is pressed. */
  onGo: (target: Place) => void;
  /** The books of the translation being read, to name places with. Codes are used without. */
  books?: readonly Book[] | undefined;
  /** The commentary to show, by id. Left out, the pane keeps the reader's own choice. */
  commentary?: string | undefined;
  /** Called when the reader picks another commentary. */
  onCommentaryChange?: ((id: string) => void) | undefined;
}

/** What has been read for a chapter of a commentary. */
type Loaded =
  | { key: string; status: "ready"; entries: CommentaryEntry[] }
  | { key: string; status: "failed"; problem: string };

/**
 * A commentary on the chapter being read, beside the text: the entries in order, with the one
 * on the verse being read marked and scrolled to. The reader switches between the commentaries
 * the app has, and a reference in an entry goes to its verse.
 */
export function CommentaryPane({
  place,
  onGo,
  books = [],
  commentary,
  onCommentaryChange,
}: CommentaryPaneProps) {
  const [available, setAvailable] = useState<ModuleInfo[] | null>(null);
  const [listProblem, setListProblem] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(() => recall<string>("commentary"));
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    listCommentaries().then(
      (found) => current && setAvailable(found),
      (error: unknown) => current && setListProblem(errorMessage(error)),
    );
    return () => {
      current = false;
    };
  }, []);

  const wanted = commentary ?? chosen;
  const shown =
    available?.find((info) => info.id === wanted) ??
    available?.find((info) => info.id === FIRST_CHOICE) ??
    available?.[0];
  const { book, chapter, verse } = place;
  const key = shown === undefined ? null : `${shown.id} ${book} ${chapter}`;

  useEffect(() => {
    if (shown === undefined || key === null) return;
    let current = true;
    commentaryChapter(shown.id, book, chapter).then(
      (entries) => current && setLoaded({ key, status: "ready", entries }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [shown, key, book, chapter]);

  // What was read last stays in view until the next chapter's entries are in, so nothing
  // flashes empty between chapters.
  const entries = loaded?.status === "ready" ? loaded.entries : [];
  const fresh = loaded?.key === key;
  const following = fresh ? entries.find((entry) => covers(entry, chapter, verse)) : undefined;
  const followingKey = following === undefined ? null : entryKey(following);
  const placed = useRef<string | null>(null);

  // Brings the entry on the verse being read to the top of the pane, or a new chapter's start.
  // Within a chapter it glides there; a new chapter is placed at once, never scrolled from the
  // top, as the text is.
  useLayoutEffect(() => {
    const box = body.current;
    if (box === null || !fresh) return;
    const sameChapter = placed.current === key;
    placed.current = key;
    const target =
      followingKey === null
        ? null
        : box.querySelector<HTMLElement>(`[data-entry="${followingKey}"]`);
    // A verse the commentary is silent on leaves the pane where the reader has it.
    if (target === null && sameChapter) return;
    const top = target === null ? 0 : Math.max(0, target.offsetTop - 12);
    const behavior = sameChapter ? scrollBehaviour() : "auto";
    if (typeof box.scrollTo === "function") {
      box.scrollTo({ top, behavior });
    } else {
      box.scrollTop = top;
    }
  }, [fresh, followingKey, key]);

  const choose = (id: string) => {
    setChosen(id);
    remember("commentary", id);
    onCommentaryChange?.(id);
  };

  const placeName = `${chapterBook(books, book)} ${chapter}`;

  return (
    <section className="commentary" aria-label="Commentary">
      <div className="commentary-head">
        {available !== null && available.length > 1 ? (
          <fieldset className="m-0 flex min-w-0 flex-1 rounded-lg border-0 bg-hover p-0.5">
            <legend className="sr-only">Which commentary</legend>
            {available.map((info) => (
              <button
                key={info.id}
                type="button"
                title={info.name}
                aria-pressed={shown?.id === info.id}
                onClick={() => choose(info.id)}
                className={`h-7 flex-1 rounded-md text-[12.5px] transition-colors ${
                  shown?.id === info.id
                    ? "bg-raised font-medium text-ink shadow-[var(--shadow-chip)]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {info.abbreviation}
              </button>
            ))}
          </fieldset>
        ) : (
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-muted">
            {shown?.name ?? "Commentary"}
          </span>
        )}
      </div>

      <div className="commentary-body" ref={body}>
        {shown !== undefined ? (
          <p className="commentary-title">
            <span className="commentary-name">{shown.name}</span>
            <span className="commentary-place">{placeName}</span>
          </p>
        ) : null}

        {listProblem !== null ? (
          <p className="commentary-quiet">{listProblem}</p>
        ) : available === null ? null : shown === undefined ? (
          <p className="commentary-quiet">No commentary is installed.</p>
        ) : loaded === null ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : loaded.status === "failed" ? (
          <p className="commentary-quiet">{loaded.problem}</p>
        ) : entries.length === 0 && fresh ? (
          <p className="commentary-quiet">
            {shown.abbreviation} has nothing on {placeName}.
          </p>
        ) : (
          <div className={fresh ? undefined : "opacity-60"}>
            {entries.map((entry) => {
              const id = entryKey(entry);
              const current = id === followingKey;
              return (
                <article
                  key={id}
                  className="commentary-entry"
                  data-entry={id}
                  data-current={current ? "" : undefined}
                  aria-current={current ? "location" : undefined}
                >
                  <h3 className="commentary-range">{rangeName(entry, chapter, books)}</h3>
                  {blocks(entry.nodes, books, onGo)}
                </article>
              );
            })}
          </div>
        )}

        {shown !== undefined ? <Credit info={shown} /> : null}
      </div>
    </section>
  );
}

/** Where the commentary comes from, and that anyone may use it. */
function Credit({ info }: { info: ModuleInfo }) {
  const free = info.license.toLowerCase() === "public domain";
  return (
    <footer className="commentary-credit">
      <p>
        {info.name}. {free ? "In the public domain." : `${info.license}.`}
      </p>
      {info.source === null ? null : <p>From {info.source}.</p>}
    </footer>
  );
}

/** An entry's place, unique in a chapter: two entries never start at the same verse. */
function entryKey(entry: CommentaryEntry): string {
  return `${entry.chapter}:${entry.verse}`;
}

/** Whether an entry is on the verse being read. An introduction is on no verse. */
function covers(entry: CommentaryEntry, chapter: number, verse: number | undefined): boolean {
  if (verse === undefined || entry.verse === 0) return false;
  const at = chapter * 1000 + verse;
  return (
    entry.chapter * 1000 + entry.verse <= at && at <= entry.end_chapter * 1000 + entry.end_verse
  );
}

/** What an entry is on: `Verses 3–5`, `Verse 31`, `1:31–2:3`, or an introduction. */
export function rangeName(
  entry: CommentaryEntry,
  chapter: number,
  books: readonly Book[] = [],
): string {
  if (entry.chapter === 0) return `Introduction to ${bookName(books, entry.book)}`;
  if (entry.verse === 0) return "Introduction";
  if (entry.chapter !== entry.end_chapter || entry.chapter !== chapter) {
    return `${entry.chapter}:${entry.verse}\u2013${entry.end_chapter}:${entry.end_verse}`;
  }
  return entry.verse === entry.end_verse
    ? `Verse ${entry.verse}`
    : `Verses ${entry.verse}\u2013${entry.end_verse}`;
}

/** A reference written out in full: `Isaiah 34:11`, `Genesis 1:3–5`. */
export function referenceName(reference: Reference, books: readonly Book[]): string {
  const { chapter, verse, end_chapter: endChapter, end_verse: endVerse } = reference;
  const end =
    endChapter !== chapter
      ? `\u2013${endChapter}:${endVerse}`
      : endVerse !== verse
        ? `\u2013${endVerse}`
        : "";
  return `${chapterBook(books, reference.book)} ${chapter}:${verse}${end}`;
}

/** Where a reference goes: its first verse, and the range when it stays in one chapter. */
export function placeOf(reference: Reference): Place {
  const { book, chapter, verse, end_chapter: endChapter, end_verse: endVerse } = reference;
  return {
    book,
    chapter,
    verse,
    ...(endChapter === chapter && endVerse !== verse ? { to: endVerse } : {}),
  };
}

/**
 * An entry's nodes as paragraphs and headings. A break starts a new paragraph. An entry never
 * changes in place, so the nodes' positions are their keys.
 */
function blocks(
  nodes: readonly ContentNode[],
  books: readonly Book[],
  onGo: (target: Place) => void,
): ReactNode[] {
  const out: ReactNode[] = [];
  let paragraph: ReactNode[] = [];
  const close = () => {
    if (paragraph.length > 0) {
      out.push(<p key={out.length}>{paragraph}</p>);
      paragraph = [];
    }
  };
  nodes.forEach((node, index) => {
    if ("heading" in node) {
      close();
      out.push(
        <h4 key={out.length} className="commentary-heading">
          {node.text}
        </h4>,
      );
    } else if ("break" in node) {
      close();
    } else if ("note" in node) {
      paragraph.push(
        // biome-ignore lint/suspicious/noArrayIndexKey: an entry never changes in place
        <span key={index} className="commentary-note">
          {node.note}
        </span>,
      );
    } else {
      // biome-ignore lint/suspicious/noArrayIndexKey: an entry never changes in place
      paragraph.push(<Words key={index} node={node} books={books} onGo={onGo} />);
    }
  });
  close();
  return out;
}

function Words({
  node,
  books,
  onGo,
}: {
  node: TextNode;
  books: readonly Book[];
  onGo: (target: Place) => void;
}) {
  const className = (node.marks ?? []).map((mark) => MARK_CLASS[mark]).join(" ") || undefined;
  const { reference } = node;
  if (reference === undefined) {
    return className === undefined ? node.text : <span className={className}>{node.text}</span>;
  }
  return (
    <button
      type="button"
      className={`commentary-link${className === undefined ? "" : ` ${className}`}`}
      title={referenceName(reference, books)}
      onClick={() => onGo(placeOf(reference))}
    >
      {node.text}
    </button>
  );
}
