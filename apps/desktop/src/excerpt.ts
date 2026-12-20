import type { SearchSegment } from "./types";

/**
 * Shortens the start of a found verse so that its first found word shows in a few lines.
 *
 * A verse is left whole when the word comes early. Otherwise it starts about `lead` characters
 * before the word, at the start of a word, after an ellipsis.
 */
export function excerpt(segments: readonly SearchSegment[], lead = 60): SearchSegment[] {
  const first = segments.findIndex((segment) => segment.hit === true);
  const before = segments.slice(0, Math.max(first, 0)).reduce((sum, s) => sum + s.text.length, 0);
  if (first === -1 || before <= lead + 20) return [...segments];

  // Characters to drop from the front, moved on to the start of the next word.
  let drop = before - lead;
  const text = segments
    .slice(0, first)
    .map((segment) => segment.text)
    .join("");
  const space = text.indexOf(" ", drop);
  drop = space === -1 || space >= before ? drop : space + 1;

  const kept: SearchSegment[] = [];
  let skipped = 0;
  for (const segment of segments) {
    if (skipped >= drop) {
      kept.push(segment);
      continue;
    }
    const left = drop - skipped;
    skipped += segment.text.length;
    if (segment.text.length > left) kept.push({ ...segment, text: segment.text.slice(left) });
  }
  const [head, ...rest] = kept;
  return head === undefined ? [] : [{ ...head, text: `\u2026${head.text}` }, ...rest];
}
