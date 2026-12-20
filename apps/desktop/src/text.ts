/**
 * Modules spell the divine name in capitals ("LORD"). Small capitals only shrink lower-case
 * letters, so each word keeps its first letter and lowers the rest to read as Lᴏʀᴅ.
 */
export function smallCapitals(text: string): string {
  return text.replace(/\p{L}+/gu, (word) => word.charAt(0) + word.slice(1).toLowerCase());
}
