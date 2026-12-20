import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useMemo } from "react";
import {
  type About,
  type GuideBlock,
  guideBlocks,
  pointOf,
  useAboutOpen,
  versesLabel,
} from "../chapterAbout";
import { MARK_CLASS } from "../marks";
import type { Place, Reference, TextNode } from "../types";

/**
 * "About this chapter", above the first verse: the guide written for Sinai, or a commentary's
 * outline of the chapter, with where it comes from at its foot. It folds away to a single line
 * and stays as the reader leaves it. It carries no verse numbers of its own, so reading aloud,
 * picking verses and the verse in view all pass it by.
 */
export function ChapterAbout({
  about,
  chapter,
  onGo,
}: {
  about: About;
  /** The chapter being read: an outline's verses are in it. */
  chapter: { book: string; chapter: number };
  onGo: (place: Place) => void;
}) {
  const open = useAboutOpen((state) => state.open);
  const setOpen = useAboutOpen((state) => state.setOpen);
  const body = useId();
  const blocks = useMemo(
    () => (about.kind === "guide" ? guideBlocks(about.guide.nodes) : []),
    [about],
  );
  const preview = about.kind === "guide" ? pointOf(blocks) : null;

  return (
    <section
      className="chapter-about"
      data-open={open ? "" : undefined}
      aria-label="About this chapter"
    >
      <button
        type="button"
        className="chapter-about-toggle"
        aria-expanded={open}
        aria-controls={body}
        onClick={() => setOpen(!open)}
      >
        <span className="chapter-about-label">About this chapter</span>
        {preview === null ? null : (
          <span
            className="chapter-about-preview"
            aria-hidden="true"
            lang={about.kind === "guide" ? about.guide.language : undefined}
          >
            {preview}
          </span>
        )}
        <ChevronDown
          size={15}
          strokeWidth={1.75}
          aria-hidden="true"
          className="chapter-about-chevron"
        />
      </button>
      <div id={body} className="chapter-about-body" inert={!open}>
        <div className="chapter-about-inner">
          {about.kind === "guide" ? (
            <div className="chapter-about-content" lang={about.guide.language}>
              <GuideView blocks={blocks} onGo={onGo} />
              <p className="chapter-about-credit">{about.guide.source ?? about.guide.name}</p>
            </div>
          ) : (
            <div className="chapter-about-content" lang="en">
              <ul className="chapter-about-steps">
                {about.outline.parts.map((part, index) => (
                  // An outline never changes in place, so a part's position is its identity.
                  // biome-ignore lint/suspicious/noArrayIndexKey: see above
                  <li key={index} className="chapter-about-step">
                    {part.verse === null ? (
                      <span className="chapter-about-verses" />
                    ) : (
                      <VersesButton
                        label={versesLabel(part.verse, part.end_verse)}
                        onGo={() =>
                          onGo({
                            ...chapter,
                            verse: part.verse ?? undefined,
                            to: part.end_verse ?? undefined,
                          })
                        }
                      />
                    )}
                    <span>{part.text}</span>
                  </li>
                ))}
              </ul>
              <p className="chapter-about-credit">From {about.outline.name}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** The guide's blocks, the steps through the chapter gathered into lists. */
function GuideView({
  blocks,
  onGo,
}: {
  blocks: readonly GuideBlock[];
  onGo: (place: Place) => void;
}) {
  const out: ReactNode[] = [];
  let steps: ReactNode[] = [];
  const closeSteps = () => {
    if (steps.length === 0) return;
    out.push(
      <ul key={`steps ${out.length}`} className="chapter-about-steps">
        {steps}
      </ul>,
    );
    steps = [];
  };
  blocks.forEach((block, index) => {
    // A guide never changes in place, so a block's position is its identity.
    const key = `${block.kind} ${index}`;
    if (block.kind === "step") {
      steps.push(
        <li key={key} className="chapter-about-step">
          <VersesButton label={block.label} onGo={() => onGo(placeOf(block.reference))} />
          <span>
            <Words content={block.content} onGo={onGo} />
          </span>
        </li>,
      );
      return;
    }
    closeSteps();
    if (block.kind === "heading") {
      out.push(
        <h3 key={key} className="chapter-about-heading">
          {block.text}
        </h3>,
      );
    } else {
      out.push(
        <p key={key} className={block.kind === "point" ? "chapter-about-point" : undefined}>
          <Words content={block.content} onGo={onGo} />
        </p>,
      );
    }
  });
  closeSteps();
  return out;
}

function VersesButton({ label, onGo }: { label: string; onGo: () => void }) {
  return (
    <button
      type="button"
      className="chapter-about-verses"
      aria-label={`Go to ${/[:–-]/.test(label) ? "verses" : "verse"} ${label}`}
      onClick={onGo}
    >
      {label}
    </button>
  );
}

/** A run of a guide's words, with its marks and the references in it to go to. */
function Words({ content, onGo }: { content: readonly TextNode[]; onGo: (place: Place) => void }) {
  return content.map((node, index) => {
    const className = (node.marks ?? []).map((mark) => MARK_CLASS[mark]).join(" ") || undefined;
    const { reference } = node;
    const key = `${index} ${node.text}`;
    if (reference === undefined) {
      return className === undefined ? (
        node.text
      ) : (
        <span key={key} className={className}>
          {node.text}
        </span>
      );
    }
    return (
      <button
        key={key}
        type="button"
        className={`chapter-about-link${className === undefined ? "" : ` ${className}`}`}
        onClick={() => onGo(placeOf(reference))}
      >
        {node.text}
      </button>
    );
  });
}

/** Where a reference goes: its first verse, and the last one when the range is in a chapter. */
function placeOf(reference: Reference): Place {
  const inOne =
    reference.end_chapter === reference.chapter && reference.end_verse !== reference.verse;
  return {
    book: reference.book,
    chapter: reference.chapter,
    verse: reference.verse,
    ...(inOne ? { to: reference.end_verse } : {}),
  };
}
