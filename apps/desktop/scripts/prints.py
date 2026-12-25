"""Cuts block prints, black on white, into the two masks the app colours (src/art, Print.tsx).

    python apps/desktop/scripts/prints.py SHEET.png EXO LEV NUM

SHEET.png holds one print or several, one above the other with white between them; name the book
of each, from the top. Every print gives BOOK.webp, its ink, for light paper, and BOOK-dark.webp,
the paper left inside the block, which is what glows on dark. Needs Pillow and NumPy.

A milestone's print (src/milestones.ts) is a square block, named by the milestone: a block nearer
square than wide is cut square, so `prints.py SHEET.png first-chapter` does it. For those, say "a
square block" where the words below say "a wide 2:1 block".

To draw one more in the same hand, give an image model an earlier print and these words:

    A linocut print, a wide 2:1 block with a rough rectangular edge on a plain white sheet. Solid
    black on pure white, no greys. Bold simplified shapes, confident gouge marks, fine detail large
    enough to read small, large calm areas, like the work of a contemporary independent
    printmaker. No text, letters, numbers, crosses, halos, churches, people, faces or hands.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).parent.parent / "src" / "art"
# Every block the same, as pages.css shows them (.print): a book's wide, a milestone's square.
SIZE = (1600, 768)
SQUARE = (768, 768)
CORNER = 64
WORN = 90
# Ink that begins further in than this belongs to the picture, not to the block's edge.
OPEN = 36


def parts(inked, count):
    """Where each of the prints begins and ends: parted at the widest white near where one should end."""
    rows = np.flatnonzero(inked)
    first, last = rows[0], rows[-1] + 1
    share = (last - first) / count
    edges = [first]
    for n in range(1, count):
        near = rows[abs(rows - (first + n * share)) < share / 8]
        widest = np.diff(near).argmax()
        edges += [near[widest] + 1, near[widest + 1]]
    return list(zip(edges[::2], [*edges[1::2], last]))


def blur(mask, radius):
    pad = radius * 3
    image = Image.fromarray((np.pad(mask, pad) * 255).astype("uint8"))
    soft = np.asarray(image.filter(ImageFilter.GaussianBlur(radius)), float) / 255
    return soft[pad:-pad, pad:-pad]


def edge(line, limit):
    """One side of the block, from where its ink begins: straight on over open sky, and a little worn."""
    at = np.arange(len(line))
    known = line < limit
    line = np.interp(at, at[known], line[known]) if known.any() else np.zeros(len(line))
    padded = np.pad(line, WORN, mode="edge")
    return np.lib.stride_tricks.sliding_window_view(padded, 2 * WORN + 1).min(axis=1)


def block_of(ink):
    """Where the block is: inside its four sides, with its corners rounded."""
    on = ink > 0.5
    height, width = on.shape
    xs, ys = np.arange(width), np.arange(height)
    first = lambda ink, axis: np.where(ink.any(axis), ink.argmax(axis), width)
    inside = (
        (xs[None] >= edge(first(on, 1), OPEN)[:, None])
        & (xs[::-1][None] >= edge(first(on[:, ::-1], 1), OPEN)[:, None])
        & (ys[:, None] >= edge(first(on, 0), OPEN)[None])
        & (ys[::-1][:, None] >= edge(first(on[::-1], 0), OPEN)[None])
    )
    across = np.maximum(CORNER - np.minimum(xs, xs[::-1]), 0)
    down = np.maximum(CORNER - np.minimum(ys, ys[::-1]), 0)
    return (inside & (np.hypot(across[None], down[:, None]) <= CORNER)).astype(float)


def paper_of(ink):
    """The paper inside the block, its edge as worn as the ink's and without a rim round dark parts."""
    block = block_of(ink)
    noise = blur(np.random.default_rng(7).random(ink.shape), 2)
    noise = (noise - noise.min()) / (noise.max() - noise.min())
    worn = np.clip((blur(block, 9) - 0.62 - (noise - 0.5) * 0.7) * 6, 0, 1)
    paper = np.clip(worn - ink, 0, 1)
    broad = blur(blur(paper, 7) > 0.85, 8) > 0.12
    rim = blur(block, 22) < 0.97
    return np.where(rim & ~broad, 0, paper)


def save(mask, name):
    # Eight steps from clear to solid are plenty for an edge, and pack far smaller than 256.
    alpha = Image.fromarray((np.round(mask * 7) / 7 * 255).astype("uint8"))
    image = Image.new("RGBA", alpha.size)
    image.putalpha(alpha)
    image.save(OUT / f"{name}.webp", lossless=True, method=6)


def main(sheet, books):
    grey = np.asarray(Image.open(sheet).convert("L"), float)
    dark = grey < 128
    for (top, foot), book in zip(parts(dark.mean(axis=1) > 0.004, len(books)), books):
        across = np.flatnonzero(dark[top:foot].mean(axis=0) > 0.01)
        crop = Image.fromarray(grey.astype("uint8")).crop((across[0], top, across[-1] + 1, foot))
        size = SIZE if crop.width > 1.4 * crop.height else SQUARE
        ink = np.clip((150 - np.asarray(crop.resize(size, Image.LANCZOS), float)) / 60, 0, 1)
        save(ink, book)
        save(paper_of(ink), f"{book}-dark")
        print(book, f"{crop.width / crop.height:.2f}:1", f"{(OUT / f'{book}.webp').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
