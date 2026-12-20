const whole = new Intl.NumberFormat("en");

/** A number written for reading: 28,269. */
export function formatNumber(value: number): string {
  return whole.format(value);
}

/** `1 verse`, `312 verses`. */
export function verseCount(count: number): string {
  return `${formatNumber(count)} ${count === 1 ? "verse" : "verses"}`;
}
