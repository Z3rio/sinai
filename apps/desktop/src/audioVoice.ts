// Playing a natural voice: each verse is asked for from the app as a WAV file and played with
// Web Audio. While one verse plays, the next is made and lined up to start on the very sample
// the first ends on, so a chapter is read without gaps between verses.

/** A verse to read: its words, the voice and the speed. */
export interface Line {
  voice: string;
  text: string;
  rate: number;
}

/** Makes the sound of a line, as the bytes of a WAV file. */
export type Synthesize = (voice: string, text: string, rate: number) => Promise<ArrayBuffer>;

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

const keyOf = (line: Line) => `${line.voice}\u0000${line.rate}\u0000${line.text}`;

interface Playing {
  key: string;
  source: AudioBufferSourceNode;
  /** When its sound ends, on the context's clock. */
  ends: number;
}

interface Heard {
  done: () => void;
  failed: (problem: string) => void;
}

/** The parts of Web Audio used here; `AudioContext` has them all. */
export type Context = Pick<
  AudioContext,
  "currentTime" | "destination" | "createBuffer" | "createBufferSource" | "resume" | "state"
>;

export class AudioVoice {
  private context: Context | null = null;
  /** Lines made or being made, by key: the one being read and the one after it. */
  private made = new Map<string, Promise<AudioBuffer>>();
  private playing: Playing | null = null;
  /** The next line, already started to follow on from the one playing. */
  private following: Playing | null = null;
  /** Bumped by every line and every stop, so work for an older one is dropped. */
  private turn = 0;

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
   * Reads `line`, then calls `done`; or `failed` if it cannot be read. `next` is the line that
   * will be asked for after it: it is made meanwhile and started the moment this one ends.
   */
  say(line: Line, next: Line | null, heard: Heard): void {
    const turn = ++this.turn;
    const key = keyOf(line);
    this.keepOnly([key, ...(next === null ? [] : [keyOf(next)])]);

    const following = this.following;
    this.following = null;
    if (following !== null && following.key === key && this.playing === null) {
      // The last line has ended and this one started on its last sample: take it over.
      this.playing = following;
      this.listen(following, turn, heard);
    } else {
      if (following !== null) this.silence(following);
      if (this.playing !== null) this.silence(this.playing);
      this.playing = null;
      this.make(line)
        .then((buffer) => {
          if (turn !== this.turn) return;
          const playing = this.start(key, buffer, 0);
          if (playing === null) {
            heard.failed("Sound cannot play here.");
            return;
          }
          this.playing = playing;
          this.listen(playing, turn, heard);
          this.lineUp(next, turn);
        })
        .catch((error: unknown) => {
          if (turn === this.turn) heard.failed(problemText(error));
        });
      return;
    }
    this.lineUp(next, turn);
  }

  /** Stops at once, and forgets what was lined up. */
  hush(): void {
    this.turn++;
    if (this.following !== null) this.silence(this.following);
    if (this.playing !== null) this.silence(this.playing);
    this.following = null;
    this.playing = null;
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
      made = this.synthesize(line.voice, line.text, line.rate).then((bytes) => {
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

  /** Starts `buffer` at `when` on the context's clock (0: now). */
  private start(key: string, buffer: AudioBuffer, when: number): Playing | null {
    const context = this.context;
    if (context === null) return null;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    const at = Math.max(when, context.currentTime);
    source.start(when === 0 ? 0 : at);
    return { key, source, ends: at + buffer.duration };
  }

  private listen(playing: Playing, turn: number, heard: Heard) {
    playing.source.onended = () => {
      if (turn !== this.turn || this.playing !== playing) return;
      this.playing = null;
      heard.done();
    };
  }

  /** Makes `next` and starts it to follow on from the line playing. */
  private lineUp(next: Line | null, turn: number) {
    if (next === null) return;
    const key = keyOf(next);
    this.make(next)
      .then((buffer) => {
        const playing = this.playing;
        if (turn !== this.turn || playing === null || this.following !== null) return;
        this.following = this.start(key, buffer, playing.ends);
      })
      // Said when the line itself is asked for.
      .catch(() => {});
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

function problemText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "The natural voice could not read this.";
}
