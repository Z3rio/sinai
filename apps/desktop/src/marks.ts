import type { Mark } from "./types";

/** The class that sets each kind of marked text apart, in the reading surface and in results. */
export const MARK_CLASS: Record<Mark, string> = {
  added: "mark-added",
  divine_name: "mark-divine-name",
  words_of_jesus: "mark-words-of-jesus",
  foreign: "mark-foreign",
  italic: "mark-italic",
  bold: "mark-bold",
};
