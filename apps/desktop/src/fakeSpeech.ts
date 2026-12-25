// A stand-in for the system's voice in tests: jsdom has no speech.

import type { VoiceLike } from "./speech";

export const voice = (name: string, lang: string, extra: Partial<VoiceLike> = {}): VoiceLike => ({
  voiceURI: name,
  name,
  lang,
  localService: true,
  default: false,
  ...extra,
});

export class FakeUtterance {
  voice: VoiceLike | null = null;
  lang = "";
  rate = 1;
  volume = 1;
  onend: ((event: unknown) => void) | null = null;
  onboundary: ((event: { charIndex: number }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor(readonly text: string) {}
}

export class FakeSynth {
  spoken: FakeUtterance[] = [];
  current: FakeUtterance | null = null;
  pending = false;
  private listeners = new Set<() => void>();
  constructor(public voices: VoiceLike[]) {}
  get speaking() {
    return this.current !== null;
  }
  getVoices() {
    return this.voices;
  }
  speak(utterance: FakeUtterance) {
    this.spoken.push(utterance);
    this.current = utterance;
  }
  cancel() {
    const was = this.current;
    this.current = null;
    was?.onerror?.({ error: "interrupted" });
  }
  /** The voice reaches the end of what it was saying. */
  finish() {
    const was = this.current;
    this.current = null;
    was?.onend?.({});
  }
  addEventListener(_type: string, listener: () => void) {
    this.listeners.add(listener);
  }
  removeEventListener(_type: string, listener: () => void) {
    this.listeners.delete(listener);
  }
  /** New voices arrive. */
  change(voices: VoiceLike[]) {
    this.voices = voices;
    for (const listener of this.listeners) listener();
  }
  /** Everything said so far, in order. */
  get said() {
    return this.spoken.map((utterance) => utterance.text);
  }
}
