"""Makes what a chapter's film hangs on (src/film): its lines, measured, and its drawings, cut.

    python scripts/film.py lines GEN 1 WORK           the lines of a chapter of the King James Version
    python scripts/film.py time WORK genesis-1        src/film/genesis-1.json, from the voices
    python scripts/film.py cut genesis-1 01-deep PICTURE.png [FOOT.png]

Run from apps/desktop; needs Pillow and NumPy. In between, the voices say the lines, from the
folder where the app keeps them:

    PACK=<voices/phonon-en> LINES=WORK/say.tsv OUT=WORK \\
        cargo test -p bible-desktop says_a_film -- --ignored

What is left is the story itself: src/film/<name>.ts, scenes and sounds hung on words.

A drawing is a wide 3:2 linocut in black and one flat red (#E00000) on white, the red being the
second block, whatever its colour in the film. An image model draws them from words like these, and
a pose from "exactly the same picture again, change only …". One too large for a screenshot may
come in two, its top and its foot.

    A linocut print that fills the whole picture edge to edge, with no border, frame or white
    margin, wide 3:2 landscape. Only solid black ink on pure white paper, no greys, no gradients, no
    paper texture; and one second ink, flat pure red (#E00000), used ONLY where I say so. Built of
    solid masses of black and white, with vigorous gouge marks that swell and taper and follow the
    form, hundreds of them; never thin even outlines and never a line drawing. Bold simplified
    shapes, like the work of a contemporary independent printmaker. A film-like composition with real depth: near things
    big and dark at the edges, far things small and light. The lowest fifth is calm and mostly
    black. Any people are seen from behind, far off or as dark shapes, dignified and fully covered
    by long hair, leaves, plants or shadow, and never show facial features. No text, letters,
    numbers, crosses, halos.
"""

import json
import re
import sqlite3
import sys
from pathlib import Path

import numpy as np
from PIL import Image

APP = Path(__file__).parent.parent
FILM = APP / "src" / "film"
LISTS = APP / "src" / "data" / "lines"
STOPS = ",;:.?!"
WIDTH = 1568


def words_of(content):
    """A verse as it is spoken: `spokenText` in src/speech.ts."""
    text = ""
    for node in json.loads(content):
        if isinstance(node, str):
            text += node
        elif "t" in node and "h" not in node:
            text += node["t"]
        elif "b" in node:
            text += " "
    return re.sub(r"\s+", " ", text.replace("¶", "")).strip()


def lines(book, chapter, work):
    """What the narrator or one speaker says in a verse, as src/lines.ts divides it."""
    # A chapter nobody speaks in has no list: the narrator reads all of it.
    turns = json.loads((LISTS / "kjv.json").read_text("utf-8")).get(book, {}).get(chapter, [])
    cast = json.loads((LISTS / "cast.json").read_text("utf-8"))
    turns = [turns[i : i + 3] for i in range(0, len(turns), 3)]
    modules = APP / "src-tauri" / "resources" / "modules" / "kjv.sqlite"
    verses = sqlite3.connect(f"{modules.as_uri()}?mode=ro", uri=True).execute(
        "SELECT verse, content FROM verses WHERE book = ? AND chapter = ? ORDER BY verse",
        (book, int(chapter)),
    )
    made, who = [], 0
    for verse, content in verses:
        text, at = words_of(content), 0
        for start, turn in [(a, w) for v, a, w in turns if v == verse] + [(len(text), None)]:
            if said := text[at:start].strip():
                name, voice = cast[who - 1] if who else (None, "spencer")
                made.append({"verse": verse, "who": name, "voice": voice, "text": said})
            at, who = start, who if turn is None else turn
    work.mkdir(parents=True, exist_ok=True)
    (work / "lines.json").write_text(json.dumps(made, ensure_ascii=False), "utf-8")
    say = "\n".join(f"L{n:02}\t{line['voice']}\t{line['text']}" for n, line in enumerate(made))
    (work / "say.tsv").write_text(say, "utf-8", newline="\n")
    for n, line in enumerate(made):
        print(n, line["verse"], line["who"] or "", line["text"], sep="\t")


def pauses(sound, rate):
    """The quiet places of a line, from and to, in seconds."""
    size = rate // 100
    level = np.abs(sound[: len(sound) // size * size]).reshape(-1, size).mean(1)
    quiet = np.convolve(level, np.ones(3) / 3, "same") < 0.004
    edges = np.flatnonzero(np.diff(np.concatenate([[False], quiet, [False]])))
    return [
        (a / 100, b / 100)
        for a, b in edges.reshape(-1, 2)
        if b - a >= 8 and a > 5 and b < len(quiet) - 5
    ]


def begins(words, quiet, dur):
    """When each word is said: the stops in the text are matched with the pauses in the sound."""
    letters = [len(re.sub(r"\W", "", word)) + 1.5 for word in words]
    cost = [size + (5 if word[-1] in STOPS else 0) for word, size in zip(words, letters)]
    at = np.concatenate([[0], np.cumsum(cost)]) / sum(cost) * dur
    known = [(0, 0.0, 0.0)]  # the word, when what is before it ends, and when it begins
    for k, word in enumerate(words[:-1], 1):
        if word[-1] not in STOPS:
            continue
        # Where it should be, moved by what the ones before it have shown.
        last, _, began = known[-1]
        due = began + (at[k] - at[last]) * (dur - began) / (dur - at[last])
        near = [
            (min(b - a, 0.5) * 1.2 - abs((a + b) / 2 - due), a, b) for a, b in quiet if a > began + 0.1
        ]
        if near and max(near)[0] > -0.55:
            known.append((k, *max(near)[1:]))
    known.append((len(words), dur, dur))
    times = []
    for (a, _, began), (b, ends, _) in zip(known, known[1:]):
        share = np.concatenate([[0], np.cumsum(letters[a:b])[:-1]]) / sum(letters[a:b])
        times += [round(float(began + part * (ends - began)), 2) for part in share]
    return times


def parts(words):
    """The words each part of a line on the screen begins at: up to about 74 letters, at a stop."""
    found, size = [0], 0
    for k, word in enumerate(words[:-1], 1):
        size += len(word) + 1
        rest = len(" ".join(words[k:]))
        if (word[-1] in STOPS and size >= 34 and rest > 14) or size >= 74:
            found.append(k)
            size = 0
    return found


def loudness(sound, rate):
    """How loud a voice is, in decibels, in the band speech is understood by, while it speaks."""
    pitch = np.maximum(np.fft.rfftfreq(len(sound), 1 / rate), 1e-6)
    band = 1 / np.sqrt((1 + (300 / pitch) ** 4) * (1 + (pitch / 4500) ** 4))
    heard = np.fft.irfft(np.fft.rfft(sound) * band, len(sound))
    size = rate // 20
    power = (heard[: len(heard) // size * size].reshape(-1, size) ** 2).mean(1)
    return 10 * np.log10(power[power > power.max() / 100].mean())


def time(work, name):
    made = json.loads((work / "lines.json").read_text("utf-8"))
    for n, line in enumerate(made):
        del line["voice"]
        data = (work / f"L{n:02}.wav").read_bytes()
        rate = int.from_bytes(data[24:28], "little")
        sound = np.frombuffer(data[44:], "<i2") / 32768
        dur, words = len(sound) / rate, line["text"].split(" ")
        # Every voice as loud as the next.
        line["dur"] = round(dur, 2)
        line["loud"] = round(float(min(2.2, 10 ** ((-20.2 - loudness(sound, rate)) / 20))), 2)
        line["t"] = begins(words, pauses(sound, rate), dur)
        line["parts"] = parts(words)
    out = FILM / f"{name}.json"
    out.write_text(json.dumps(made, ensure_ascii=False), "utf-8", newline="\n")
    print(f"{len(made)} lines, {sum(line['dur'] for line in made):.0f} seconds. Now: pnpm exec biome check --write {out}")


def cut(name, drawing, *pictures):
    """The two blocks of a print, as src/film/press.ts takes them: black in red, red in green."""
    height = round(WIDTH * 2 / 3)
    shots = []
    for picture in pictures:
        image = Image.open(picture).convert("RGB")
        size = (WIDTH, round(image.height * WIDTH / image.width))
        shots.append(np.asarray(image.resize(size, Image.LANCZOS), float))
    whole = shots[0]
    if len(shots) == 2:
        # They overlap, by how much depends on how tall the drawing came: where they agree says it.
        foot, over = shots[1], len(whole)
        apart = lambda top: np.abs(whole[top:, ::4] - foot[: over - top, ::4]).mean()
        top = min(range(over - len(foot) + 1, over - 100), key=apart)
        if apart(top) > 12:
            sys.exit(f"{drawing}: the two pictures do not meet")
        join = (top + over) // 2
        whole = np.concatenate([whole[:join], foot[join - top :]])
    if len(whole) < height - 2:
        sys.exit(f"{drawing}: too low, {len(whole)} of {height} rows")
    spare = max(0, len(whole) - height) // 2
    whole = whole[spare : spare + height]
    r, g, b = (whole[..., i] for i in range(3))
    red = np.clip((r - np.maximum(g, b) - 60) / 110, 0, 1)
    black = np.clip((200 - whole @ [0.3, 0.59, 0.11]) / 150, 0, 1) * (1 - red)
    blocks = np.stack([black, red, np.zeros_like(red)], -1)
    out = FILM / "art" / name / f"{drawing}.webp"
    out.parent.mkdir(parents=True, exist_ok=True)
    image = Image.fromarray((np.round(blocks * 15) * 17).astype("uint8"))
    image.save(out, lossless=True, quality=80, method=4)
    print(out, f"{out.stat().st_size // 1024} kB")


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["lines", book, chapter, work]:
            lines(book, chapter, Path(work).resolve())
        case ["time", work, name]:
            time(Path(work), name)
        case ["cut", name, drawing, *pictures] if len(pictures) in (1, 2):
            cut(name, drawing, *pictures)
        case _:
            sys.exit(__doc__)
