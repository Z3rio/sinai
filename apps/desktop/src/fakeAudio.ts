// A stand-in for Web Audio in tests: jsdom has none. Time only moves when a test moves it, and
// a sound ends, calling its `onended`, when time passes its end.

export class FakeBuffer {
  readonly duration: number;
  private readonly data: Float32Array;
  constructor(
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.duration = length / sampleRate;
    this.data = new Float32Array(length);
  }
  getChannelData(_channel: number) {
    return this.data;
  }
}

export class FakeSource {
  buffer: FakeBuffer | null = null;
  onended: (() => void) | null = null;
  /** When it starts on the context's clock, once started. */
  startsAt: number | null = null;
  /** How far into its sound it starts. */
  offset = 0;
  stopped = false;
  ended = false;
  constructor(private readonly context: FakeAudioContext) {}
  connect() {}
  start(when = 0, offset = 0) {
    this.startsAt = Math.max(when, this.context.currentTime);
    this.offset = offset;
  }
  stop() {
    this.stopped = true;
  }
  get endsAt() {
    return (this.startsAt ?? 0) + (this.buffer?.duration ?? 0) - this.offset;
  }
}

/** A gain that only keeps what was asked of its level: `[level, when]`, in order. */
export class FakeGain {
  readonly asked: [level: number, when: number][] = [];
  readonly gain = {
    cancelScheduledValues: () => {
      this.asked.length = 0;
    },
    setValueAtTime: (level: number, when: number) => {
      this.asked.push([level, when]);
    },
    linearRampToValueAtTime: (level: number, when: number) => {
      this.asked.push([level, when]);
    },
  };
  connect() {}
}

export class FakeAudioContext {
  currentTime = 0;
  state: "suspended" | "running" = "suspended";
  readonly destination = {};
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];

  resume() {
    this.state = "running";
    return Promise.resolve();
  }
  createBuffer(_channels: number, length: number, sampleRate: number) {
    return new FakeBuffer(length, sampleRate);
  }
  createBufferSource() {
    const source = new FakeSource(this);
    this.sources.push(source);
    return source;
  }
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }

  /** The sources sounding or waiting to, in the order they start. */
  get scheduled() {
    return this.sources
      .filter((source) => source.startsAt !== null && !source.stopped && !source.ended)
      .sort((a, b) => (a.startsAt ?? 0) - (b.startsAt ?? 0));
  }

  /** Moves time on by `seconds`, ending each sound whose end it passes, in order. */
  advance(seconds: number) {
    const until = this.currentTime + seconds;
    for (;;) {
      const next = this.scheduled
        .filter((source) => source.endsAt <= until)
        .sort((a, b) => a.endsAt - b.endsAt)[0];
      if (next === undefined) break;
      this.currentTime = next.endsAt;
      next.ended = true;
      next.onended?.();
    }
    this.currentTime = until;
  }
}

/** A mono 16-bit WAV file of `seconds` of silence at `rate` samples a second. */
export function wave(seconds: number, rate = 1000): ArrayBuffer {
  const samples = Math.round(seconds * rate);
  const bytes = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(bytes);
  const text = (at: number, value: string) => {
    for (let i = 0; i < 4; i++) view.setUint8(at + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  return bytes;
}
