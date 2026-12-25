// The sounds of a film, and the room its voices are heard in. The sounds follow the voice: they are
// told again and again where in the film it is, and start and fade by that.

import { type Film, level } from "./film";

const FILES = import.meta.glob<string>("./sound/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});

/** How far ahead, in seconds, a sound is fetched, and set going. */
const [SOON, NEXT] = [20, 0.3];

/** The sound of a room: `seconds` until it is gone, and how bright. */
function room(context: AudioContext, seconds: number, bright: number): ConvolverNode {
  const size = Math.round(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, size, context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let low = 0;
    for (let i = 0; i < size; i++) {
      low += (Math.random() * 2 - 1 - low) * bright;
      data[i] = low * Math.exp((-5.5 * i) / size) * Math.min(1, i / 900);
    }
  }
  const convolver = context.createConvolver();
  convolver.buffer = buffer;
  return convolver;
}

export class Desk {
  /** Everything but the voices: off while reading waits. */
  private readonly effects: GainNode;
  private readonly duck: GainNode;
  private readonly voices: GainNode;
  private readonly hall: ConvolverNode;
  private readonly air: ConvolverNode;
  private readonly buffers = new Map<string, AudioBuffer | null>();
  private readonly beds = new Map<string, GainNode>();
  private singles: AudioScheduledSourceNode[] = [];
  /** Up to where in the film the single sounds have been set going; null while it stands. */
  private upTo: number | null = null;
  private last = 0;

  constructor(
    readonly film: Film,
    readonly context: AudioContext,
    /** Where it all goes out: with the voices, so that a sleep timer fades both. */
    to: AudioNode = context.destination,
  ) {
    const out = context.createDynamicsCompressor();
    out.threshold.value = -10;
    out.ratio.value = 3;
    out.connect(to);
    this.effects = context.createGain();
    this.effects.gain.value = 0;
    this.duck = context.createGain();
    this.effects.connect(this.duck).connect(out);
    this.voices = context.createGain();
    this.voices.gain.value = 1.15;
    this.voices.connect(out);
    // A wide room for God's voice, the open air for the others.
    this.hall = room(context, 3.4, 0.32);
    this.air = room(context, 0.9, 0.5);
    this.hall.connect(out);
    this.air.connect(out);
  }

  /** Where the voice saying `text` goes in: made as loud as the others, in its room. */
  voice(text: string): AudioNode {
    // As it is said, not as it is written: “Lord” for “LORD”.
    const said = text.toLowerCase();
    const line = this.film.lines.find((one) => one.text.toLowerCase() === said);
    const gain = this.context.createGain();
    gain.gain.value = line?.loud ?? 1.2;
    gain.connect(this.voices);
    const wet = this.context.createGain();
    wet.gain.value = line?.who === "God" ? 0.4 : line?.who === "The serpent" ? 0.25 : 0.1;
    gain.connect(wet).connect(line?.who === "God" ? this.hall : this.air);
    return gain;
  }

  /** The film stands at `time`, and goes `rate` times its own pace. */
  follow(time: number, rate: number): void {
    const { context, film } = this;
    const now = context.currentTime;
    if (this.upTo === null || time < this.last - 0.5 || time > this.last + 2) {
      this.silence();
      this.upTo = time;
      this.effects.gain.setTargetAtTime(1, now, 0.1);
    }
    this.last = time;
    this.duck.gain.setTargetAtTime(level(film.duck, time + 0.1), now, 0.08);
    for (const { name, keys } of film.beds) {
      const [first, end] = [keys[0]?.[0] ?? 0, keys.at(-1)?.[0] ?? 0];
      if (time > first - SOON && time < end) this.fetch(name);
      this.bed(name)?.gain.setTargetAtTime(level(keys, time + 0.1), now, 0.12);
    }
    for (const { name, at, loud, side } of film.sounds) {
      if (at < this.upTo || at > time + SOON) continue;
      this.fetch(name);
      const buffer = this.buffers.get(name);
      if (at > time + NEXT || buffer == null) continue;
      const source = context.createBufferSource();
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      source.buffer = buffer;
      gain.gain.value = loud;
      pan.pan.value = side;
      source.connect(gain).connect(pan).connect(this.effects);
      source.start(now + Math.max(0, (at - time) / rate));
      source.onended = () => {
        this.singles = this.singles.filter((one) => one !== source);
      };
      this.singles.push(source);
    }
    this.upTo = time + NEXT;
  }

  /** Lets the sounds fade out until the film goes on. */
  rest(): void {
    if (this.upTo === null) return;
    this.upTo = null;
    const now = this.context.currentTime;
    this.effects.gain.setTargetAtTime(0, now, 0.12);
    for (const single of this.singles) single.stop(now + 0.8);
    this.singles = [];
  }

  private silence() {
    for (const single of this.singles) single.stop();
    this.singles = [];
  }

  private fetch(name: string) {
    const file = FILES[`./sound/${name}.mp3`];
    if (file === undefined || this.buffers.has(name)) return;
    this.buffers.set(name, null);
    fetch(file)
      .then((answer) => answer.arrayBuffer())
      .then((bytes) => this.context.decodeAudioData(bytes))
      .then((buffer) => this.buffers.set(name, buffer))
      // Without a sound the film goes on.
      .catch(() => {});
  }

  /** The gain of a sound that lies under the rest, going round and round once it is here. */
  private bed(name: string): GainNode | undefined {
    const buffer = this.buffers.get(name);
    const running = this.beds.get(name);
    if (running !== undefined || buffer == null) return running;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.buffer = buffer;
    source.loop = true;
    // A bed goes round in 24 seconds; its file goes on for one more, to go round without a seam.
    source.loopStart = 0.5;
    source.loopEnd = 24.5;
    source.connect(gain).connect(this.effects);
    source.start();
    this.beds.set(name, gain);
    return gain;
  }
}
