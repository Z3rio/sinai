// Playing the natural voices: each line (what one person says in one verse) is asked for from the
// app as a WAV file and played with Web Audio. While one plays, those after it are made, and the
// next is lined up on the sound's own clock, so a chapter is read with the pauses it should have
// and no others.

/** A line to read: the pack, its words, who reads them, the speed, and the pause before it. */
export interface Line {
  pack: string;
  text: string;
  voice: string;
  rate: number;
  /** Seconds of silence between the line before and this one. */
  pause: number;
  /** Seconds of silence after it before it counts as heard, where there are any. */
  rest?: number;
}

/** Makes the sound of a line, as the bytes of a WAV file. */
export type Synthesize = (
  pack: string,
  text: string,
  voice: string,
  rate: number,
) => Promise<ArrayBuffer>;

/** Mono samples from -1 to 1. */
export interface Samples {
  sampleRate: number;
  data: Float32Array;
}

/** Reads a mono WAV file of 16-bit or 32-bit float samples. */
export function parseWav(bytes: ArrayBuffer): Samples {
  const view = new DataView(bytes);
  const text = (at: number) =>
    String.fromCharCode(
      view.getUint8(at),
      view.getUint8(at + 1),
      view.getUint8(at + 2),
      view.getUint8(at + 3),
    );
  if (bytes.byteLength < 12 || text(0) !== "RIFF" || text(8) !== "WAVE") {
    throw new Error("The voice sent something that is not sound.");
  }
  let format = 0;
  let bits = 0;
  let channels = 1;
  let sampleRate = 0;
  let at = 12;
  while (at + 8 <= bytes.byteLength) {
    const id = text(at);
    const size = view.getUint32(at + 4, true);
    const body = at + 8;
    if (id === "fmt ") {
      format = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
    } else if (id === "data") {
      const end = Math.min(bytes.byteLength, body + size);
      if (channels !== 1 || sampleRate === 0) break;
      if (format === 1 && bits === 16) {
        const data = new Float32Array(Math.floor((end - body) / 2));
        for (let i = 0; i < data.length; i++) data[i] = view.getInt16(body + i * 2, true) / 32768;
        return { sampleRate, data };
      }
      if (format === 3 && bits === 32) {
        const data = new Float32Array(Math.floor((end - body) / 4));
        for (let i = 0; i < data.length; i++) data[i] = view.getFloat32(body + i * 4, true);
        return { sampleRate, data };
      }
      break;
    }
    at = body + size + (size % 2);
  }
  throw new Error("The voice sent sound in a form Sinai does not play.");
}

const keyOf = (line: Line) => [line.pack, line.voice, line.rate, line.text].join("\u0000");

interface Playing {
  key: string;
  source: AudioBufferSourceNode;
  /** When its sound starts and ends, on the context's clock. */
  starts: number;
  ends: number;
}

interface Heard {
  done: () => void;
  failed: (problem: string) => void;
}

/** The parts of Web Audio used here; `AudioContext` has them all. */
export type Context = Pick<
  AudioContext,
  | "currentTime"
  | "destination"
  | "createBuffer"
  | "createBufferSource"
  | "createGain"
  | "resume"
  | "state"
>;

/** How long the voice takes to sink to nothing before a sleep timer stops it, in seconds. */
export const FADE = 30;

export class AudioVoice {
  private context: Context | null = null;
  /** Lines made or being made, by key: the one being read and those after it. */
  private made = new Map<string, Promise<AudioBuffer>>();
  private playing: Playing | null = null;
  /** The next line, already started to follow on from the one playing. */
  private following: Playing | null = null;
  /** Bumped by every line and every stop, so work for an older one is dropped. */
  private turn = 0;
  /** Where the sound of a line goes, if not straight out: the room of a film, which ends in `out`. */
  through: ((text: string, context: Context, out: AudioNode) => AudioNode) | null = null;
  /** What everything goes out through, so that it can fade. */
  private out: GainNode | null = null;

  constructor(
    private readonly synthesize: Synthesize,
    private readonly makeContext: () => Context | null,
  ) {}

  /**
   * Makes sure the sound can play. Call it straight from a press: on the iPhone, sound can
   * only be woken by one. False where there is no Web Audio.
   */
  wake(): boolean {
    this.context ??= this.makeContext();
    if (this.context === null) return false;
    if (this.context.state !== "running") void this.context.resume().catch(() => {});
    return true;
  }

  /**
   * Reads `line`, then calls `done`; or `failed` if it cannot be read. `after` are the lines that
   * will be asked for after it: they are made meanwhile, and the first follows on from this one.
   * `from` (0 to 1) is how much of the line was heard already, for one taken up again; below 0 it is
   * how many seconds of silence come first.
   */
  say(line: Line, after: readonly Line[], heard: Heard, from = 0): void {
    const turn = ++this.turn;
    const key = keyOf(line);
    this.keepOnly([key, ...after.map(keyOf)]);

    const following = this.following;
    this.following = null;
    if (following !== null && following.key === key && this.playing === null) {
      // The last line has ended and this one started on its last sample: take it over.
      this.playing = following;
      this.listen(following, turn, heard, line.rest);
    } else {
      if (following !== null) this.silence(following);
      if (this.playing !== null) this.silence(this.playing);
      this.playing = null;
      this.make(line)
        .then((buffer) => {
          if (turn !== this.turn) return;
          const skipped = from > 0 ? quietBefore(buffer, from * buffer.duration) : 0;
          const when = from < 0 ? (this.context?.currentTime ?? 0) - from : 0;
          const playing = this.start(line, buffer, when, skipped);
          if (playing === null) {
            heard.failed("Sound cannot play here.");
            return;
          }
          this.playing = playing;
          this.listen(playing, turn, heard, line.rest);
          void this.lineUp(after, turn);
        })
        .catch((error: unknown) => {
          if (turn === this.turn) heard.failed(problemText(error));
        });
      return;
    }
    void this.lineUp(after, turn);
  }

  /** How much of the line playing has been heard, from 0 to 1. */
  heard(): number {
    const { playing, context } = this;
    if (playing === null || context === null) return 0;
    const part = (context.currentTime - playing.starts) / (playing.ends - playing.starts);
    return Math.min(1, Math.max(0, part));
  }

  /**
   * How far into the line playing it is, in seconds (below 0 while the line is still to come), and
   * how long the line is; null while there is none.
   */
  place(): { into: number; lasts: number } | null {
    const { playing, context } = this;
    if (playing === null || context === null) return null;
    return { into: context.currentTime - playing.starts, lasts: playing.ends - playing.starts };
  }

  /** Stops at once, and forgets what was lined up. */
  hush(): void {
    this.turn++;
    if (this.following !== null) this.silence(this.following);
    if (this.playing !== null) this.silence(this.playing);
    this.following = null;
    this.playing = null;
  }

  /**
   * Lets the sound sink to nothing over the last `FADE` of the `left` seconds there are, for a
   * sleep timer; null brings it back in full. It is set on the sound's own clock, so it holds
   * with the screen off.
   */
  fade(left: number | null): void {
    const context = this.context;
    if (context === null) return;
    const { gain } = this.output(context);
    const now = context.currentTime;
    const level = left === null ? 1 : Math.min(1, Math.max(0, left / FADE));
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    if (left === null || left <= 0) return;
    gain.setValueAtTime(level, now + Math.max(0, left - FADE));
    gain.linearRampToValueAtTime(0, now + left);
  }

  private output(context: Context): GainNode {
    if (this.out === null) {
      this.out = context.createGain();
      this.out.connect(context.destination);
    }
    return this.out;
  }

  /** Forgets everything made, for when the voice or the speed changes for good. */
  forget(): void {
    this.hush();
    this.made.clear();
  }

  private make(line: Line): Promise<AudioBuffer> {
    const key = keyOf(line);
    let made = this.made.get(key);
    if (made === undefined) {
      made = this.synthesize(line.pack, line.text, line.voice, line.rate).then((bytes) => {
        const context = this.context ?? this.makeContext();
        this.context = context;
        if (context === null) throw new Error("Sound cannot play here.");
        const { sampleRate, data } = parseWav(bytes);
        const buffer = context.createBuffer(1, Math.max(1, data.length), sampleRate);
        buffer.getChannelData(0).set(data);
        return buffer;
      });
      // A line that failed is asked for afresh next time.
      made.catch(() => {
        if (this.made.get(key) === made) this.made.delete(key);
      });
      this.made.set(key, made);
    }
    return made;
  }

  private keepOnly(keys: readonly string[]) {
    for (const key of this.made.keys()) if (!keys.includes(key)) this.made.delete(key);
  }

  /** Starts `buffer`, without its first `skipped` seconds, at `when` on the context's clock (0: now). */
  private start(line: Line, buffer: AudioBuffer, when: number, skipped = 0): Playing | null {
    const context = this.context;
    if (context === null) return null;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const out = this.output(context);
    source.connect(this.through?.(line.text, context, out) ?? out);
    const at = Math.max(when, context.currentTime);
    source.start(when === 0 ? 0 : at, skipped);
    return { key: keyOf(line), source, starts: at - skipped, ends: at - skipped + buffer.duration };
  }

  private listen(playing: Playing, turn: number, heard: Heard, rest = 0) {
    const over = () => {
      if (turn !== this.turn || this.playing !== playing) return;
      this.playing = null;
      heard.done();
    };
    playing.source.onended = rest > 0 ? () => setTimeout(over, rest * 1000) : over;
  }

  /**
   * Makes the lines `after` the one playing, one at a time, and starts the first of them to
   * follow on from it. Several, because a short line is over before a long one after it is made.
   */
  private async lineUp(after: readonly Line[], turn: number) {
    try {
      for (const [index, line] of after.entries()) {
        const buffer = await this.make(line);
        if (turn !== this.turn) return;
        const playing = this.playing;
        if (index > 0 || playing === null || this.following !== null) continue;
        this.following = this.start(line, buffer, playing.ends + line.pause);
      }
    } catch {
      // Said when the line itself is asked for.
    }
  }

  private silence(playing: Playing) {
    playing.source.onended = null;
    try {
      playing.source.stop();
    } catch {
      // Never started, or already over.
    }
  }
}

/** The quietest moment in the half second before `at`, so that sound cut there does not begin mid-word. */
function quietBefore(buffer: AudioBuffer, at: number): number {
  const data = buffer.getChannelData(0);
  const piece = Math.round(buffer.sampleRate * 0.02);
  const end = Math.floor(at * buffer.sampleRate);
  let [quietest, least] = [end, Number.POSITIVE_INFINITY];
  for (let from = end - piece; from >= Math.max(0, end - buffer.sampleRate / 2); from -= piece) {
    let loud = 0;
    for (let i = from; i < from + piece; i++) loud += Math.abs(data[i] ?? 0);
    if (loud < least) [quietest, least] = [from, loud];
  }
  return quietest / buffer.sampleRate;
}

function problemText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "The natural voice could not read this.";
}
