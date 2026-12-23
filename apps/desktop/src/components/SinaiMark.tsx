/** The mountain's two faces, in a box of 100 by 53. */
export const MARK_FACES = {
  light: "M0 53 7 44.5 18.5 39 25 28.5 42 23 51.5 12 69 0 72 21 67.5 32 80.5 53Z",
  shadow: "M69 0 82.5 22.5 91 30 100 53 88.5 53 73.5 32 75.5 22Z",
};

/**
 * Sinai's mark: the mountain from the app icon (`src-tauri/icons/source/app-icon.svg`) without
 * its tile, for the interface. The face towards the light takes the text colour (`currentColor`)
 * and the face in shadow the accent, so the mark wears the colour of the part of the Bible being
 * read, as everything else does. The icon's cream and gold belong to the icon alone.
 *
 * Its box is 100 by 53. Give it a width; the height follows.
 */
export function SinaiMark({
  width,
  label,
  className,
}: {
  width: number;
  /** What a screen reader says. Leave it out where the name is written beside the mark. */
  label?: string;
  className?: string;
}) {
  const faces = (
    <>
      <path fill="currentColor" d={MARK_FACES.light} />
      <path fill="var(--accent)" d={MARK_FACES.shadow} />
    </>
  );
  const box = {
    viewBox: "0 0 100 53",
    width,
    height: (width * 53) / 100,
    className,
    focusable: "false" as const,
  };
  return label === undefined ? (
    <svg {...box} aria-hidden="true">
      {faces}
    </svg>
  ) : (
    <svg {...box} role="img" aria-label={label}>
      <title>{label}</title>
      {faces}
    </svg>
  );
}
